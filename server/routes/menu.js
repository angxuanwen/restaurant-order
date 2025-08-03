const express = require('express');
const router = express.Router();
const db = require('../config/database');
const moment = require('moment');

// Get all menu items with dynamic optimization
router.get('/', async (req, res) => {
  try {
    const { category, timeOfDay, weather, userPreferences } = req.query;
    
    let query = `
      SELECT * FROM menu_items 
      WHERE is_available = true
    `;
    const params = [];

    // Filter by category if provided
    if (category) {
      query += ' AND category = ?';
      params.push(category);
    }

    query += ' ORDER BY popularity_score DESC, name ASC';

    const [items] = await db.execute(query, params);
    
    // Apply dynamic optimization based on time, weather, and preferences
    const optimizedItems = await optimizeMenuItems(items, {
      timeOfDay: timeOfDay || getCurrentTimeOfDay(),
      weather: weather || 'normal',
      userPreferences: userPreferences ? JSON.parse(userPreferences) : null
    });

    res.json({
      success: true,
      data: optimizedItems,
      optimization: {
        timeOfDay: timeOfDay || getCurrentTimeOfDay(),
        weather: weather || 'normal',
        appliedFilters: category ? [category] : []
      }
    });

  } catch (error) {
    console.error('Error fetching menu:', error);
    res.status(500).json({ success: false, message: 'Error fetching menu items' });
  }
});

// Get menu items by category
router.get('/category/:category', async (req, res) => {
  try {
    const { category } = req.params;
    const { timeOfDay, weather } = req.query;

    const [items] = await db.execute(`
      SELECT * FROM menu_items 
      WHERE category = ? AND is_available = true
      ORDER BY popularity_score DESC, name ASC
    `, [category]);

    const optimizedItems = await optimizeMenuItems(items, {
      timeOfDay: timeOfDay || getCurrentTimeOfDay(),
      weather: weather || 'normal'
    });

    res.json({
      success: true,
      data: optimizedItems,
      category: category
    });

  } catch (error) {
    console.error('Error fetching menu by category:', error);
    res.status(500).json({ success: false, message: 'Error fetching menu items' });
  }
});

// Get trending items (top 5 by popularity)
router.get('/trending', async (req, res) => {
  try {
    const [items] = await db.execute(`
      SELECT * FROM menu_items 
      WHERE is_available = true
      ORDER BY popularity_score DESC 
      LIMIT 5
    `);

    res.json({
      success: true,
      data: items.map(item => ({
        ...item,
        nutrition_tags: JSON.parse(item.nutrition_tags),
        trending: true
      }))
    });

  } catch (error) {
    console.error('Error fetching trending items:', error);
    res.status(500).json({ success: false, message: 'Error fetching trending items' });
  }
});

// Get nutrition-balanced meal suggestions
router.get('/suggestions', async (req, res) => {
  try {
    const { preferences, budget, mealType } = req.query;
    const userPrefs = preferences ? JSON.parse(preferences) : {};
    
    // Get all available items
    const [allItems] = await db.execute(`
      SELECT * FROM menu_items WHERE is_available = true
    `);

    // Generate nutrition-balanced suggestions
    const suggestions = generateNutritionBalancedSuggestions(allItems, userPrefs, budget, mealType);

    res.json({
      success: true,
      data: suggestions,
      nutritionInfo: {
        carbs: suggestions.carbs,
        proteins: suggestions.proteins,
        vegetables: suggestions.vegetables,
        beverages: suggestions.beverages,
        desserts: suggestions.desserts
      }
    });

  } catch (error) {
    console.error('Error generating suggestions:', error);
    res.status(500).json({ success: false, message: 'Error generating suggestions' });
  }
});

// Update item popularity (called when item is ordered)
router.post('/:id/popularity', async (req, res) => {
  try {
    const { id } = req.params;
    const { increment = 1 } = req.body;

    await db.execute(`
      UPDATE menu_items 
      SET popularity_score = popularity_score + ? 
      WHERE id = ?
    `, [increment, id]);

    // Emit real-time update
    const io = req.app.get('io');
    io.to('menu-updates').emit('menu-updated', { itemId: id, popularityIncrement: increment });

    res.json({ success: true, message: 'Popularity updated' });

  } catch (error) {
    console.error('Error updating popularity:', error);
    res.status(500).json({ success: false, message: 'Error updating popularity' });
  }
});

// Helper function to optimize menu items based on context
async function optimizeMenuItems(items, context) {
  const { timeOfDay, weather, userPreferences } = context;
  
  return items.map(item => {
    let optimizedItem = {
      ...item,
      nutrition_tags: JSON.parse(item.nutrition_tags),
      labels: []
    };

    // Add time-based labels
    if (timeOfDay === 'breakfast' && item.category === 'main') {
      optimizedItem.labels.push('Breakfast Special');
    } else if (timeOfDay === 'lunch' && item.category === 'main') {
      optimizedItem.labels.push('Lunch Favorite');
    } else if (timeOfDay === 'dinner' && item.category === 'main') {
      optimizedItem.labels.push('Dinner Choice');
    }

    // Add weather-based labels
    if (weather === 'rainy' && item.category === 'main') {
      optimizedItem.labels.push('Perfect for Rainy Day');
    } else if (weather === 'hot' && item.category === 'beverage') {
      optimizedItem.labels.push('Refreshing');
    }

    // Add popularity labels
    if (item.popularity_score > 50) {
      optimizedItem.labels.push('🔥 Hot Today');
    } else if (item.popularity_score > 20) {
      optimizedItem.labels.push('Trending Now');
    }

    // Add nutrition labels
    if (optimizedItem.nutrition_tags.includes('healthy')) {
      optimizedItem.labels.push('Healthy Choice');
    }
    if (optimizedItem.nutrition_tags.includes('vegetarian')) {
      optimizedItem.labels.push('Vegetarian');
    }

    return optimizedItem;
  });
}

// Helper function to get current time of day
function getCurrentTimeOfDay() {
  const hour = moment().hour();
  if (hour >= 6 && hour < 12) return 'breakfast';
  if (hour >= 12 && hour < 17) return 'lunch';
  if (hour >= 17 && hour < 22) return 'dinner';
  return 'late-night';
}

// Helper function to generate nutrition-balanced suggestions
function generateNutritionBalancedSuggestions(allItems, userPrefs, budget, mealType) {
  const items = allItems.map(item => ({
    ...item,
    nutrition_tags: JSON.parse(item.nutrition_tags)
  }));

  // Filter items based on user preferences
  let filteredItems = items;
  if (userPrefs.dietaryRestrictions) {
    if (userPrefs.dietaryRestrictions.includes('vegetarian')) {
      filteredItems = filteredItems.filter(item => 
        item.nutrition_tags.includes('vegetarian')
      );
    }
    if (userPrefs.dietaryRestrictions.includes('halal')) {
      // Add halal filtering logic
    }
  }

  if (userPrefs.dislikedIngredients) {
    filteredItems = filteredItems.filter(item => 
      !userPrefs.dislikedIngredients.some(ingredient => 
        item.description.toLowerCase().includes(ingredient.toLowerCase())
      )
    );
  }

  // Categorize items
  const carbs = filteredItems.filter(item => 
    item.nutrition_tags.includes('carbs') && item.category !== 'beverage'
  );
  const proteins = filteredItems.filter(item => 
    item.nutrition_tags.includes('protein')
  );
  const vegetables = filteredItems.filter(item => 
    item.nutrition_tags.includes('vegetables')
  );
  const beverages = filteredItems.filter(item => 
    item.category === 'beverage'
  );
  const desserts = filteredItems.filter(item => 
    item.category === 'dessert'
  );

  // Generate balanced meal suggestions
  const suggestions = {
    carbs: carbs.slice(0, 3),
    proteins: proteins.slice(0, 3),
    vegetables: vegetables.slice(0, 2),
    beverages: beverages.slice(0, 2),
    desserts: desserts.slice(0, 2)
  };

  return suggestions;
}

module.exports = router; 