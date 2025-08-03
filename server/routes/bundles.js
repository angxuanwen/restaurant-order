const express = require('express');
const router = express.Router();
const db = require('../config/database');

// Get all available bundles
router.get('/', async (req, res) => {
  try {
    const [bundles] = await db.execute(`
      SELECT * FROM bundles WHERE is_active = true
    `);

    // Get detailed bundle information with menu items
    const detailedBundles = await Promise.all(
      bundles.map(async (bundle) => {
        const itemIds = JSON.parse(bundle.items);
        const [items] = await db.execute(`
          SELECT * FROM menu_items WHERE id IN (${itemIds.map(() => '?').join(',')})
        `, itemIds);

        // Calculate bundle details
        const subtotal = items.reduce((sum, item) => sum + parseFloat(item.price), 0);
        const discountAmount = (subtotal * bundle.discount_percentage) / 100;
        const discountedSubtotal = subtotal - discountAmount;
        
        // Calculate SST for applicable items
        const sstApplicableItems = items.filter(item => item.is_sst_applicable);
        const sstAmount = sstApplicableItems.reduce((sum, item) => sum + (parseFloat(item.price) * 0.06), 0);
        const totalPrice = discountedSubtotal + sstAmount;

        return {
          ...bundle,
          items: items.map(item => ({
            ...item,
            nutrition_tags: JSON.parse(item.nutrition_tags)
          })),
          pricing: {
            subtotal: subtotal.toFixed(2),
            discountPercentage: bundle.discount_percentage,
            discountAmount: discountAmount.toFixed(2),
            discountedSubtotal: discountedSubtotal.toFixed(2),
            sstAmount: sstAmount.toFixed(2),
            totalPrice: totalPrice.toFixed(2)
          },
          nutritionInfo: calculateBundleNutrition(items)
        };
      })
    );

    res.json({
      success: true,
      data: detailedBundles
    });

  } catch (error) {
    console.error('Error fetching bundles:', error);
    res.status(500).json({ success: false, message: 'Error fetching bundles' });
  }
});

// Get personalized bundle suggestions
router.get('/suggestions', async (req, res) => {
  try {
    const { preferences, budget, mealType, timeOfDay } = req.query;
    const userPrefs = preferences ? JSON.parse(preferences) : {};

    // Get all available menu items
    const [allItems] = await db.execute(`
      SELECT * FROM menu_items WHERE is_available = true
    `);

    // Generate personalized bundle suggestions
    const suggestions = await generatePersonalizedBundles(allItems, userPrefs, budget, mealType, timeOfDay);

    res.json({
      success: true,
      data: suggestions,
      userPreferences: userPrefs,
      mealType: mealType,
      timeOfDay: timeOfDay
    });

  } catch (error) {
    console.error('Error generating bundle suggestions:', error);
    res.status(500).json({ success: false, message: 'Error generating suggestions' });
  }
});

// Create a custom bundle
router.post('/custom', async (req, res) => {
  try {
    const { items, name, description } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Items are required' });
    }

    // Validate that all items exist
    const itemIds = items.map(item => item.id);
    const [existingItems] = await db.execute(`
      SELECT * FROM menu_items WHERE id IN (${itemIds.map(() => '?').join(',')})
    `, itemIds);

    if (existingItems.length !== itemIds.length) {
      return res.status(400).json({ success: false, message: 'Some items not found' });
    }

    // Calculate pricing
    const subtotal = existingItems.reduce((sum, item) => sum + parseFloat(item.price), 0);
    const sstApplicableItems = existingItems.filter(item => item.is_sst_applicable);
    const sstAmount = sstApplicableItems.reduce((sum, item) => sum + (parseFloat(item.price) * 0.06), 0);
    const totalPrice = subtotal + sstAmount;

    const customBundle = {
      name: name || 'Custom Bundle',
      description: description || 'Your personalized meal combination',
      items: existingItems.map(item => ({
        ...item,
        nutrition_tags: JSON.parse(item.nutrition_tags)
      })),
      pricing: {
        subtotal: subtotal.toFixed(2),
        sstAmount: sstAmount.toFixed(2),
        totalPrice: totalPrice.toFixed(2)
      },
      nutritionInfo: calculateBundleNutrition(existingItems)
    };

    res.json({
      success: true,
      data: customBundle
    });

  } catch (error) {
    console.error('Error creating custom bundle:', error);
    res.status(500).json({ success: false, message: 'Error creating custom bundle' });
  }
});

// Get nutrition-balanced bundle suggestions
router.get('/nutrition-balanced', async (req, res) => {
  try {
    const { preferences, budget } = req.query;
    const userPrefs = preferences ? JSON.parse(preferences) : {};

    const [allItems] = await db.execute(`
      SELECT * FROM menu_items WHERE is_available = true
    `);

    const balancedBundles = generateNutritionBalancedBundles(allItems, userPrefs, budget);

    res.json({
      success: true,
      data: balancedBundles,
      nutritionGuidelines: {
        carbs: 'Base of the meal (rice, pasta, bread)',
        proteins: 'Essential for muscle building',
        vegetables: 'Important for vitamins and fiber',
        beverages: 'Hydration and refreshment',
        desserts: 'Sweet ending (optional)'
      }
    });

  } catch (error) {
    console.error('Error generating nutrition-balanced bundles:', error);
    res.status(500).json({ success: false, message: 'Error generating balanced bundles' });
  }
});

// Helper function to calculate bundle nutrition
function calculateBundleNutrition(items) {
  const nutritionTags = items.flatMap(item => JSON.parse(item.nutrition_tags));
  
  const nutritionCount = {
    carbs: nutritionTags.filter(tag => tag === 'carbs').length,
    proteins: nutritionTags.filter(tag => tag === 'protein').length,
    vegetables: nutritionTags.filter(tag => tag === 'vegetables').length,
    fruits: nutritionTags.filter(tag => tag === 'fruits').length,
    healthy: nutritionTags.filter(tag => tag === 'healthy').length,
    vegetarian: nutritionTags.filter(tag => tag === 'vegetarian').length
  };

  const balance = {
    hasCarbs: nutritionCount.carbs > 0,
    hasProteins: nutritionCount.proteins > 0,
    hasVegetables: nutritionCount.vegetables > 0,
    isBalanced: nutritionCount.carbs > 0 && nutritionCount.proteins > 0 && nutritionCount.vegetables > 0,
    isHealthy: nutritionCount.healthy > 0,
    isVegetarian: nutritionCount.vegetarian === items.length
  };

  return {
    counts: nutritionCount,
    balance: balance,
    score: calculateNutritionScore(nutritionCount)
  };
}

// Helper function to calculate nutrition score
function calculateNutritionScore(nutritionCount) {
  let score = 0;
  
  // Base score for having essential components
  if (nutritionCount.carbs > 0) score += 20;
  if (nutritionCount.proteins > 0) score += 25;
  if (nutritionCount.vegetables > 0) score += 20;
  if (nutritionCount.fruits > 0) score += 10;
  
  // Bonus for healthy options
  if (nutritionCount.healthy > 0) score += 15;
  
  // Bonus for balance
  if (nutritionCount.carbs > 0 && nutritionCount.proteins > 0 && nutritionCount.vegetables > 0) {
    score += 10;
  }
  
  return Math.min(score, 100);
}

// Helper function to generate personalized bundles
async function generatePersonalizedBundles(allItems, userPrefs, budget, mealType, timeOfDay) {
  const items = allItems.map(item => ({
    ...item,
    nutrition_tags: JSON.parse(item.nutrition_tags)
  }));

  // Filter items based on preferences
  let filteredItems = items;
  
  if (userPrefs.dietaryRestrictions) {
    if (userPrefs.dietaryRestrictions.includes('vegetarian')) {
      filteredItems = filteredItems.filter(item => 
        item.nutrition_tags.includes('vegetarian')
      );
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
  const mains = filteredItems.filter(item => item.category === 'main');
  const sides = filteredItems.filter(item => item.category === 'side');
  const beverages = filteredItems.filter(item => item.category === 'beverage');
  const desserts = filteredItems.filter(item => item.category === 'dessert');

  // Generate bundle suggestions
  const suggestions = [];

  // Suggestion 1: Complete Meal
  if (mains.length > 0 && sides.length > 0 && beverages.length > 0) {
    const main = mains[0];
    const side = sides[0];
    const beverage = beverages[0];
    
    const bundleItems = [main, side, beverage];
    const subtotal = bundleItems.reduce((sum, item) => sum + parseFloat(item.price), 0);
    const sstAmount = bundleItems
      .filter(item => item.is_sst_applicable)
      .reduce((sum, item) => sum + (parseFloat(item.price) * 0.06), 0);
    const totalPrice = subtotal + sstAmount;

    suggestions.push({
      name: 'Complete Meal Bundle',
      description: 'A balanced meal with main course, side, and beverage',
      items: bundleItems,
      pricing: {
        subtotal: subtotal.toFixed(2),
        sstAmount: sstAmount.toFixed(2),
        totalPrice: totalPrice.toFixed(2)
      },
      nutritionInfo: calculateBundleNutrition(bundleItems),
      type: 'complete-meal'
    });
  }

  // Suggestion 2: Quick Bite
  if (mains.length > 0 && beverages.length > 0) {
    const main = mains[1] || mains[0];
    const beverage = beverages[1] || beverages[0];
    
    const bundleItems = [main, beverage];
    const subtotal = bundleItems.reduce((sum, item) => sum + parseFloat(item.price), 0);
    const sstAmount = bundleItems
      .filter(item => item.is_sst_applicable)
      .reduce((sum, item) => sum + (parseFloat(item.price) * 0.06), 0);
    const totalPrice = subtotal + sstAmount;

    suggestions.push({
      name: 'Quick Bite',
      description: 'Perfect for a quick meal on the go',
      items: bundleItems,
      pricing: {
        subtotal: subtotal.toFixed(2),
        sstAmount: sstAmount.toFixed(2),
        totalPrice: totalPrice.toFixed(2)
      },
      nutritionInfo: calculateBundleNutrition(bundleItems),
      type: 'quick-bite'
    });
  }

  // Suggestion 3: Sweet Treat
  if (desserts.length > 0 && beverages.length > 0) {
    const dessert = desserts[0];
    const beverage = beverages.find(b => b.nutrition_tags.includes('caffeine')) || beverages[0];
    
    const bundleItems = [dessert, beverage];
    const subtotal = bundleItems.reduce((sum, item) => sum + parseFloat(item.price), 0);
    const sstAmount = bundleItems
      .filter(item => item.is_sst_applicable)
      .reduce((sum, item) => sum + (parseFloat(item.price) * 0.06), 0);
    const totalPrice = subtotal + sstAmount;

    suggestions.push({
      name: 'Sweet Treat',
      description: 'Indulge in dessert with a perfect beverage pairing',
      items: bundleItems,
      pricing: {
        subtotal: subtotal.toFixed(2),
        sstAmount: sstAmount.toFixed(2),
        totalPrice: totalPrice.toFixed(2)
      },
      nutritionInfo: calculateBundleNutrition(bundleItems),
      type: 'sweet-treat'
    });
  }

  return suggestions;
}

// Helper function to generate nutrition-balanced bundles
function generateNutritionBalancedBundles(allItems, userPrefs, budget) {
  const items = allItems.map(item => ({
    ...item,
    nutrition_tags: JSON.parse(item.nutrition_tags)
  }));

  // Filter based on preferences
  let filteredItems = items;
  if (userPrefs.dietaryRestrictions && userPrefs.dietaryRestrictions.includes('vegetarian')) {
    filteredItems = filteredItems.filter(item => 
      item.nutrition_tags.includes('vegetarian')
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

  const balancedBundles = [];

  // Balanced Meal Bundle
  if (carbs.length > 0 && proteins.length > 0 && vegetables.length > 0 && beverages.length > 0) {
    const bundleItems = [carbs[0], proteins[0], vegetables[0], beverages[0]];
    const subtotal = bundleItems.reduce((sum, item) => sum + parseFloat(item.price), 0);
    const sstAmount = bundleItems
      .filter(item => item.is_sst_applicable)
      .reduce((sum, item) => sum + (parseFloat(item.price) * 0.06), 0);
    const totalPrice = subtotal + sstAmount;

    balancedBundles.push({
      name: 'Perfectly Balanced Meal',
      description: 'Follows the nutrition pyramid with carbs, proteins, vegetables, and hydration',
      items: bundleItems,
      pricing: {
        subtotal: subtotal.toFixed(2),
        sstAmount: sstAmount.toFixed(2),
        totalPrice: totalPrice.toFixed(2)
      },
      nutritionInfo: calculateBundleNutrition(bundleItems),
      type: 'balanced-meal'
    });
  }

  return balancedBundles;
}

module.exports = router; 