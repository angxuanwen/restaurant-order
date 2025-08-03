const express = require('express');
const router = express.Router();
const db = require('../config/database');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Register new user
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, firebase_uid } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password are required' });
    }

    // Check if user already exists
    const [existingUsers] = await db.execute(`
      SELECT id FROM users WHERE email = ?
    `, [email]);

    if (existingUsers.length > 0) {
      return res.status(400).json({ success: false, message: 'User already exists' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create user
    const [result] = await db.execute(`
      INSERT INTO users (name, email, firebase_uid, preferences)
      VALUES (?, ?, ?, ?)
    `, [name, email, firebase_uid || null, JSON.stringify({})]);

    const userId = result.insertId;

    // Generate JWT token
    const token = jwt.sign(
      { userId, email, name },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '24h' }
    );

    res.json({
      success: true,
      data: {
        user: {
          id: userId,
          name,
          email,
          preferences: {}
        },
        token
      }
    });

  } catch (error) {
    console.error('Error registering user:', error);
    res.status(500).json({ success: false, message: 'Error registering user' });
  }
});

// Login user
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    // Find user
    const [users] = await db.execute(`
      SELECT * FROM users WHERE email = ?
    `, [email]);

    if (users.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const user = users[0];

    // Check password
    const isValidPassword = await bcrypt.compare(password, user.password || '');
    
    if (!isValidPassword) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    // Generate JWT token
    const token = jwt.sign(
      { userId: user.id, email: user.email, name: user.name },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '24h' }
    );

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          preferences: JSON.parse(user.preferences || '{}')
        },
        token
      }
    });

  } catch (error) {
    console.error('Error logging in:', error);
    res.status(500).json({ success: false, message: 'Error logging in' });
  }
});

// Firebase authentication verification
router.post('/firebase-verify', async (req, res) => {
  try {
    const { firebase_uid, name, email } = req.body;

    if (!firebase_uid || !email) {
      return res.status(400).json({ success: false, message: 'Firebase UID and email are required' });
    }

    // Check if user exists
    const [users] = await db.execute(`
      SELECT * FROM users WHERE firebase_uid = ? OR email = ?
    `, [firebase_uid, email]);

    let user;

    if (users.length > 0) {
      // User exists, update firebase_uid if needed
      user = users[0];
      if (!user.firebase_uid) {
        await db.execute(`
          UPDATE users SET firebase_uid = ? WHERE id = ?
        `, [firebase_uid, user.id]);
      }
    } else {
      // Create new user
      const [result] = await db.execute(`
        INSERT INTO users (name, email, firebase_uid, preferences)
        VALUES (?, ?, ?, ?)
      `, [name || email, email, firebase_uid, JSON.stringify({})]);

      user = {
        id: result.insertId,
        name: name || email,
        email,
        firebase_uid,
        preferences: '{}'
      };
    }

    // Generate JWT token
    const token = jwt.sign(
      { userId: user.id, email: user.email, name: user.name },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '24h' }
    );

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          preferences: JSON.parse(user.preferences || '{}')
        },
        token
      }
    });

  } catch (error) {
    console.error('Error verifying Firebase auth:', error);
    res.status(500).json({ success: false, message: 'Error verifying authentication' });
  }
});

// Verify JWT token
router.get('/verify', async (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');

    // Get user from database
    const [users] = await db.execute(`
      SELECT * FROM users WHERE id = ?
    `, [decoded.userId]);

    if (users.length === 0) {
      return res.status(401).json({ success: false, message: 'User not found' });
    }

    const user = users[0];

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          preferences: JSON.parse(user.preferences || '{}')
        }
      }
    });

  } catch (error) {
    console.error('Error verifying token:', error);
    res.status(401).json({ success: false, message: 'Invalid token' });
  }
});

// Middleware to verify JWT token
const authenticateToken = (req, res, next) => {
  const token = req.headers.authorization?.replace('Bearer ', '');

  if (!token) {
    return res.status(401).json({ success: false, message: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Invalid token' });
  }
};

// Protected route example
router.get('/protected', authenticateToken, (req, res) => {
  res.json({
    success: true,
    message: 'Access granted to protected route',
    user: req.user
  });
});

module.exports = router; 