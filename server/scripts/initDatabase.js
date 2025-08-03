const mysql = require('mysql2/promise');
require('dotenv').config();

async function initDatabase() {
  let connection;
  
  try {
    // Create connection without database first
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || ''
    });

    // Create database if it doesn't exist
    await connection.execute(`CREATE DATABASE IF NOT EXISTS ${process.env.DB_NAME || 'restaurant_db'}`);
    await connection.execute(`USE ${process.env.DB_NAME || 'restaurant_db'}`);

    // Create tables
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS users (
        id INT PRIMARY KEY AUTO_INCREMENT,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(100) UNIQUE NOT NULL,
        firebase_uid VARCHAR(100) UNIQUE,
        preferences JSON,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS menu_items (
        id INT PRIMARY KEY AUTO_INCREMENT,
        name VARCHAR(100) NOT NULL,
        description TEXT,
        price DECIMAL(10,2) NOT NULL,
        category ENUM('appetizer', 'main', 'dessert', 'beverage', 'side') NOT NULL,
        nutrition_tags JSON,
        is_sst_applicable BOOLEAN DEFAULT TRUE,
        is_available BOOLEAN DEFAULT TRUE,
        popularity_score INT DEFAULT 0,
        image_url VARCHAR(255),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS orders (
        id INT PRIMARY KEY AUTO_INCREMENT,
        user_id INT,
        items JSON NOT NULL,
        subtotal DECIMAL(10,2) NOT NULL,
        sst_amount DECIMAL(10,2) DEFAULT 0,
        total_price DECIMAL(10,2) NOT NULL,
        status ENUM('pending', 'confirmed', 'preparing', 'ready', 'delivered', 'cancelled') DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS bundles (
        id INT PRIMARY KEY AUTO_INCREMENT,
        name VARCHAR(100) NOT NULL,
        description TEXT,
        items JSON NOT NULL,
        discount_percentage DECIMAL(5,2) DEFAULT 0,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS feedback (
        id INT PRIMARY KEY AUTO_INCREMENT,
        user_id INT,
        order_id INT,
        rating INT CHECK (rating >= 1 AND rating <= 5),
        comment TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
        FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL
      )
    `);

    // Insert sample western food menu items
    const menuItems = [
      // Appetizers
      {
        name: 'Bruschetta',
        description: 'Toasted bread topped with fresh tomatoes, basil, and mozzarella',
        price: 8.50,
        category: 'appetizer',
        nutrition_tags: JSON.stringify(['vegetarian', 'carbs', 'protein']),
        is_sst_applicable: true,
        image_url: '/images/bruschetta.jpg'
      },
      {
        name: 'Garlic Bread',
        description: 'Crusty bread with garlic butter and herbs',
        price: 6.00,
        category: 'appetizer',
        nutrition_tags: JSON.stringify(['vegetarian', 'carbs']),
        is_sst_applicable: true,
        image_url: '/images/garlic-bread.jpg'
      },
      {
        name: 'Caesar Salad',
        description: 'Fresh romaine lettuce with Caesar dressing, croutons, and parmesan',
        price: 12.00,
        category: 'appetizer',
        nutrition_tags: JSON.stringify(['vegetarian', 'vegetables', 'protein']),
        is_sst_applicable: true,
        image_url: '/images/caesar-salad.jpg'
      },

      // Main Courses
      {
        name: 'Classic Beef Burger',
        description: 'Juicy beef patty with lettuce, tomato, cheese, and special sauce',
        price: 18.00,
        category: 'main',
        nutrition_tags: JSON.stringify(['protein', 'carbs', 'vegetables']),
        is_sst_applicable: true,
        image_url: '/images/beef-burger.jpg'
      },
      {
        name: 'Grilled Chicken Breast',
        description: 'Herb-marinated chicken breast with roasted vegetables',
        price: 22.00,
        category: 'main',
        nutrition_tags: JSON.stringify(['protein', 'vegetables']),
        is_sst_applicable: true,
        image_url: '/images/grilled-chicken.jpg'
      },
      {
        name: 'Spaghetti Carbonara',
        description: 'Pasta with eggs, cheese, pancetta, and black pepper',
        price: 20.00,
        category: 'main',
        nutrition_tags: JSON.stringify(['carbs', 'protein']),
        is_sst_applicable: true,
        image_url: '/images/carbonara.jpg'
      },
      {
        name: 'Grilled Salmon',
        description: 'Atlantic salmon with lemon butter sauce and seasonal vegetables',
        price: 28.00,
        category: 'main',
        nutrition_tags: JSON.stringify(['protein', 'vegetables', 'healthy']),
        is_sst_applicable: true,
        image_url: '/images/grilled-salmon.jpg'
      },
      {
        name: 'Beef Steak',
        description: 'Premium beef steak with garlic mashed potatoes',
        price: 35.00,
        category: 'main',
        nutrition_tags: JSON.stringify(['protein', 'carbs']),
        is_sst_applicable: true,
        image_url: '/images/beef-steak.jpg'
      },
      {
        name: 'Margherita Pizza',
        description: 'Traditional pizza with tomato sauce, mozzarella, and basil',
        price: 16.00,
        category: 'main',
        nutrition_tags: JSON.stringify(['vegetarian', 'carbs', 'protein']),
        is_sst_applicable: true,
        image_url: '/images/margherita-pizza.jpg'
      },

      // Sides
      {
        name: 'French Fries',
        description: 'Crispy golden fries with sea salt',
        price: 7.00,
        category: 'side',
        nutrition_tags: JSON.stringify(['vegetarian', 'carbs']),
        is_sst_applicable: true,
        image_url: '/images/french-fries.jpg'
      },
      {
        name: 'Onion Rings',
        description: 'Beer-battered onion rings with ranch dipping sauce',
        price: 8.00,
        category: 'side',
        nutrition_tags: JSON.stringify(['vegetarian', 'carbs']),
        is_sst_applicable: true,
        image_url: '/images/onion-rings.jpg'
      },
      {
        name: 'Mashed Potatoes',
        description: 'Creamy mashed potatoes with butter and herbs',
        price: 6.00,
        category: 'side',
        nutrition_tags: JSON.stringify(['vegetarian', 'carbs']),
        is_sst_applicable: true,
        image_url: '/images/mashed-potatoes.jpg'
      },

      // Beverages
      {
        name: 'Coca Cola',
        description: 'Classic Coca Cola soft drink',
        price: 4.00,
        category: 'beverage',
        nutrition_tags: JSON.stringify(['beverage', 'sweet']),
        is_sst_applicable: false,
        image_url: '/images/coca-cola.jpg'
      },
      {
        name: 'Orange Juice',
        description: 'Fresh squeezed orange juice',
        price: 5.00,
        category: 'beverage',
        nutrition_tags: JSON.stringify(['beverage', 'fruits', 'vitamin-c']),
        is_sst_applicable: false,
        image_url: '/images/orange-juice.jpg'
      },
      {
        name: 'Coffee',
        description: 'Freshly brewed coffee',
        price: 4.50,
        category: 'beverage',
        nutrition_tags: JSON.stringify(['beverage', 'caffeine']),
        is_sst_applicable: false,
        image_url: '/images/coffee.jpg'
      },
      {
        name: 'Iced Tea',
        description: 'Refreshing iced tea with lemon',
        price: 4.00,
        category: 'beverage',
        nutrition_tags: JSON.stringify(['beverage', 'refreshing']),
        is_sst_applicable: false,
        image_url: '/images/iced-tea.jpg'
      },

      // Desserts
      {
        name: 'Chocolate Cake',
        description: 'Rich chocolate cake with chocolate ganache',
        price: 9.00,
        category: 'dessert',
        nutrition_tags: JSON.stringify(['vegetarian', 'sweet', 'dessert']),
        is_sst_applicable: true,
        image_url: '/images/chocolate-cake.jpg'
      },
      {
        name: 'Cheesecake',
        description: 'New York style cheesecake with berry compote',
        price: 10.00,
        category: 'dessert',
        nutrition_tags: JSON.stringify(['vegetarian', 'sweet', 'dessert']),
        is_sst_applicable: true,
        image_url: '/images/cheesecake.jpg'
      },
      {
        name: 'Apple Pie',
        description: 'Traditional apple pie with vanilla ice cream',
        price: 8.50,
        category: 'dessert',
        nutrition_tags: JSON.stringify(['vegetarian', 'sweet', 'dessert', 'fruits']),
        is_sst_applicable: true,
        image_url: '/images/apple-pie.jpg'
      }
    ];

    // Insert menu items
    for (const item of menuItems) {
      await connection.execute(`
        INSERT IGNORE INTO menu_items (name, description, price, category, nutrition_tags, is_sst_applicable, image_url)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [item.name, item.description, item.price, item.category, item.nutrition_tags, item.is_sst_applicable, item.image_url]);
    }

    // Insert sample bundles
    const bundles = [
      {
        name: 'Classic Combo',
        description: 'Beef Burger + French Fries + Coca Cola',
        items: JSON.stringify([1, 11, 13]), // IDs of the items
        discount_percentage: 10.00
      },
      {
        name: 'Healthy Choice',
        description: 'Grilled Chicken + Caesar Salad + Orange Juice',
        items: JSON.stringify([5, 3, 14]),
        discount_percentage: 8.00
      },
      {
        name: 'Italian Feast',
        description: 'Spaghetti Carbonara + Garlic Bread + Coffee',
        items: JSON.stringify([6, 2, 15]),
        discount_percentage: 12.00
      },
      {
        name: 'Sweet Ending',
        description: 'Chocolate Cake + Coffee',
        items: JSON.stringify([16, 15]),
        discount_percentage: 5.00
      }
    ];

    for (const bundle of bundles) {
      await connection.execute(`
        INSERT IGNORE INTO bundles (name, description, items, discount_percentage)
        VALUES (?, ?, ?, ?)
      `, [bundle.name, bundle.description, bundle.items, bundle.discount_percentage]);
    }

    console.log('Database initialized successfully!');
    console.log('Sample menu items and bundles have been added.');

  } catch (error) {
    console.error('Error initializing database:', error);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

initDatabase(); 