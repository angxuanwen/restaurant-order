const express = require('express');
const router = express.Router();
const db = require('../config/database');

// Get user profile
router.get('/profile/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    const [users] = await db.execute(`
      SELECT id, name, email, preferences, created_at 
      FROM users WHERE id = ?
    `, [userId]);

    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const user = users[0];

    res.json({
      success: true,
      data: {
        ...user,
        preferences: JSON.parse(user.preferences || '{}')
      }
    });

  } catch (error) {
    console.error('Error fetching user profile:', error);
    res.status(500).json({ success: false, message: 'Error fetching user profile' });
  }
});

// Update user preferences
router.put('/preferences/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { preferences } = req.body;

    if (!preferences) {
      return res.status(400).json({ success: false, message: 'Preferences are required' });
    }

    // Validate preferences structure
    const validPreferences = {
      favoriteFlavors: preferences.favoriteFlavors || [],
      dietaryRestrictions: preferences.dietaryRestrictions || [],
      dislikedIngredients: preferences.dislikedIngredients || [],
      spiceLevel: preferences.spiceLevel || 'medium',
      mealSize: preferences.mealSize || 'regular',
      budget: preferences.budget || 'medium'
    };

    await db.execute(`
      UPDATE users SET preferences = ? WHERE id = ?
    `, [JSON.stringify(validPreferences), userId]);

    res.json({
      success: true,
      data: {
        userId,
        preferences: validPreferences
      },
      message: 'Preferences updated successfully'
    });

  } catch (error) {
    console.error('Error updating preferences:', error);
    res.status(500).json({ success: false, message: 'Error updating preferences' });
  }
});

// Get user order history
router.get('/orders/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { limit = 10, offset = 0 } = req.query;

    const [orders] = await db.execute(`
      SELECT * FROM orders 
      WHERE user_id = ? 
      ORDER BY created_at DESC 
      LIMIT ? OFFSET ?
    `, [userId, parseInt(limit), parseInt(offset)]);

    // Get detailed order information
    const detailedOrders = await Promise.all(
      orders.map(async (order) => {
        const orderItems = JSON.parse(order.items);
        const itemIds = orderItems.map(item => item.id);
        
        const [menuItems] = await db.execute(`
          SELECT * FROM menu_items WHERE id IN (${itemIds.map(() => '?').join(',')})
        `, itemIds);

        return {
          ...order,
          items: menuItems.map(item => ({
            ...item,
            nutrition_tags: JSON.parse(item.nutrition_tags),
            quantity: orderItems.find(orderItem => orderItem.id === item.id)?.quantity || 1
          }))
        };
      })
    );

    res.json({
      success: true,
      data: detailedOrders
    });

  } catch (error) {
    console.error('Error fetching user orders:', error);
    res.status(500).json({ success: false, message: 'Error fetching user orders' });
  }
});

// Get user favorite items (based on order history)
router.get('/favorites/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    // Get user's order history
    const [orders] = await db.execute(`
      SELECT items FROM orders WHERE user_id = ?
    `, [userId]);

    // Count item frequencies
    const itemCounts = {};
    orders.forEach(order => {
      const orderItems = JSON.parse(order.items);
      orderItems.forEach(item => {
        itemCounts[item.id] = (itemCounts[item.id] || 0) + (item.quantity || 1);
      });
    });

    // Get top 5 favorite items
    const favoriteItemIds = Object.entries(itemCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([id]) => parseInt(id));

    if (favoriteItemIds.length === 0) {
      return res.json({
        success: true,
        data: [],
        message: 'No order history found'
      });
    }

    const [favoriteItems] = await db.execute(`
      SELECT * FROM menu_items 
      WHERE id IN (${favoriteItemIds.map(() => '?').join(',')})
      ORDER BY FIELD(id, ${favoriteItemIds.map(() => '?').join(',')})
    `, [...favoriteItemIds, ...favoriteItemIds]);

    res.json({
      success: true,
      data: favoriteItems.map(item => ({
        ...item,
        nutrition_tags: JSON.parse(item.nutrition_tags),
        orderCount: itemCounts[item.id]
      }))
    });

  } catch (error) {
    console.error('Error fetching user favorites:', error);
    res.status(500).json({ success: false, message: 'Error fetching user favorites' });
  }
});

// Get personalized recommendations based on user preferences and history
router.get('/recommendations/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    // Get user preferences
    const [users] = await db.execute(`
      SELECT preferences FROM users WHERE id = ?
    `, [userId]);

    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const userPreferences = JSON.parse(users[0].preferences || '{}');

    // Get all available menu items
    const [allItems] = await db.execute(`
      SELECT * FROM menu_items WHERE is_available = true
    `);

    // Filter and score items based on preferences
    const scoredItems = allItems.map(item => {
      const nutritionTags = JSON.parse(item.nutrition_tags);
      let score = 0;

      // Score based on favorite flavors
      if (userPreferences.favoriteFlavors) {
        userPreferences.favoriteFlavors.forEach(flavor => {
          if (item.description.toLowerCase().includes(flavor.toLowerCase()) ||
              item.name.toLowerCase().includes(flavor.toLowerCase())) {
            score += 10;
          }
        });
      }

      // Score based on dietary restrictions
      if (userPreferences.dietaryRestrictions) {
        if (userPreferences.dietaryRestrictions.includes('vegetarian') && 
            nutritionTags.includes('vegetarian')) {
          score += 20;
        }
      }

      // Penalty for disliked ingredients
      if (userPreferences.dislikedIngredients) {
        userPreferences.dislikedIngredients.forEach(ingredient => {
          if (item.description.toLowerCase().includes(ingredient.toLowerCase())) {
            score -= 50;
          }
        });
      }

      // Score based on popularity
      score += item.popularity_score * 0.1;

      return {
        ...item,
        nutrition_tags: nutritionTags,
        recommendationScore: score
      };
    });

    // Sort by recommendation score and return top 10
    const recommendations = scoredItems
      .filter(item => item.recommendationScore > 0)
      .sort((a, b) => b.recommendationScore - a.recommendationScore)
      .slice(0, 10);

    res.json({
      success: true,
      data: recommendations,
      userPreferences: userPreferences
    });

  } catch (error) {
    console.error('Error generating recommendations:', error);
    res.status(500).json({ success: false, message: 'Error generating recommendations' });
  }
});

// Update user profile
router.put('/profile/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { name, email } = req.body;

    if (!name || !email) {
      return res.status(400).json({ success: false, message: 'Name and email are required' });
    }

    // Check if email is already taken by another user
    const [existingUsers] = await db.execute(`
      SELECT id FROM users WHERE email = ? AND id != ?
    `, [email, userId]);

    if (existingUsers.length > 0) {
      return res.status(400).json({ success: false, message: 'Email already taken' });
    }

    await db.execute(`
      UPDATE users SET name = ?, email = ? WHERE id = ?
    `, [name, email, userId]);

    res.json({
      success: true,
      data: {
        userId,
        name,
        email
      },
      message: 'Profile updated successfully'
    });

  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({ success: false, message: 'Error updating profile' });
  }
});

// Get user statistics
router.get('/stats/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    // Get total orders
    const [totalOrders] = await db.execute(`
      SELECT COUNT(*) as total FROM orders WHERE user_id = ?
    `, [userId]);

    // Get total spent
    const [totalSpent] = await db.execute(`
      SELECT SUM(total_price) as total FROM orders WHERE user_id = ? AND status != 'cancelled'
    `, [userId]);

    // Get favorite category
    const [categoryStats] = await db.execute(`
      SELECT 
        mi.category,
        COUNT(*) as order_count
      FROM orders o
      JOIN menu_items mi ON JSON_CONTAINS(o.items, JSON_OBJECT('id', mi.id))
      WHERE o.user_id = ?
      GROUP BY mi.category
      ORDER BY order_count DESC
      LIMIT 1
    `, [userId]);

    // Get average order value
    const [avgOrder] = await db.execute(`
      SELECT AVG(total_price) as average FROM orders WHERE user_id = ? AND status != 'cancelled'
    `, [userId]);

    res.json({
      success: true,
      data: {
        totalOrders: totalOrders[0].total,
        totalSpent: totalSpent[0].total || 0,
        favoriteCategory: categoryStats[0]?.category || 'None',
        averageOrderValue: avgOrder[0].average || 0
      }
    });

  } catch (error) {
    console.error('Error fetching user stats:', error);
    res.status(500).json({ success: false, message: 'Error fetching user statistics' });
  }
});

module.exports = router; 