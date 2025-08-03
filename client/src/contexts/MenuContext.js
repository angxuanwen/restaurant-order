import React, { createContext, useContext, useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import axios from 'axios';

const MenuContext = createContext();

export const useMenu = () => {
  const context = useContext(MenuContext);
  if (!context) {
    throw new Error('useMenu must be used within a MenuProvider');
  }
  return context;
};

export const MenuProvider = ({ children }) => {
  const [menuItems, setMenuItems] = useState([]);
  const [bundles, setBundles] = useState([]);
  const [trendingItems, setTrendingItems] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [socket, setSocket] = useState(null);
  const [optimizationContext, setOptimizationContext] = useState({
    timeOfDay: 'lunch',
    weather: 'normal',
    userPreferences: null
  });

  // Initialize socket connection
  useEffect(() => {
    const newSocket = io('http://localhost:5000');
    setSocket(newSocket);

    newSocket.on('connect', () => {
      console.log('Connected to server');
      newSocket.emit('join-menu-updates');
    });

    newSocket.on('menu-updated', (data) => {
      console.log('Menu updated:', data);
      // Refresh menu data when updates occur
      fetchMenuItems();
    });

    newSocket.on('order-created', (data) => {
      console.log('Order created:', data);
      // Update trending items when orders are placed
      fetchTrendingItems();
    });

    return () => {
      newSocket.disconnect();
    };
  }, []);

  // Get current time of day
  const getCurrentTimeOfDay = () => {
    const hour = new Date().getHours();
    if (hour >= 6 && hour < 12) return 'breakfast';
    if (hour >= 12 && hour < 17) return 'lunch';
    if (hour >= 17 && hour < 22) return 'dinner';
    return 'late-night';
  };

  // Fetch menu items with dynamic optimization
  const fetchMenuItems = async (category = null) => {
    try {
      setLoading(true);
      const params = {
        timeOfDay: getCurrentTimeOfDay(),
        weather: optimizationContext.weather,
        userPreferences: optimizationContext.userPreferences ? 
          JSON.stringify(optimizationContext.userPreferences) : null
      };

      if (category) {
        params.category = category;
      }

      const response = await axios.get('/api/menu', { params });
      setMenuItems(response.data.data);
    } catch (error) {
      console.error('Error fetching menu items:', error);
    } finally {
      setLoading(false);
    }
  };

  // Fetch bundles
  const fetchBundles = async () => {
    try {
      const response = await axios.get('/api/bundles');
      setBundles(response.data.data);
    } catch (error) {
      console.error('Error fetching bundles:', error);
    }
  };

  // Fetch trending items
  const fetchTrendingItems = async () => {
    try {
      const response = await axios.get('/api/menu/trending');
      setTrendingItems(response.data.data);
    } catch (error) {
      console.error('Error fetching trending items:', error);
    }
  };

  // Fetch personalized suggestions
  const fetchSuggestions = async (preferences = null) => {
    try {
      const params = {
        preferences: preferences ? JSON.stringify(preferences) : null,
        mealType: 'lunch',
        timeOfDay: getCurrentTimeOfDay()
      };

      const response = await axios.get('/api/bundles/suggestions', { params });
      setSuggestions(response.data.data);
    } catch (error) {
      console.error('Error fetching suggestions:', error);
    }
  };

  // Fetch nutrition-balanced bundles
  const fetchNutritionBalancedBundles = async (preferences = null) => {
    try {
      const params = {
        preferences: preferences ? JSON.stringify(preferences) : null
      };

      const response = await axios.get('/api/bundles/nutrition-balanced', { params });
      return response.data.data;
    } catch (error) {
      console.error('Error fetching nutrition-balanced bundles:', error);
      return [];
    }
  };

  // Update optimization context
  const updateOptimizationContext = (newContext) => {
    setOptimizationContext(prev => ({ ...prev, ...newContext }));
  };

  // Get menu items by category
  const getMenuItemsByCategory = (category) => {
    return menuItems.filter(item => item.category === category);
  };

  // Get menu categories
  const getCategories = () => {
    const categories = [...new Set(menuItems.map(item => item.category))];
    return categories.map(category => ({
      name: category,
      displayName: category.charAt(0).toUpperCase() + category.slice(1),
      count: menuItems.filter(item => item.category === category).length
    }));
  };

  // Search menu items
  const searchMenuItems = (query) => {
    if (!query) return menuItems;
    
    const lowercaseQuery = query.toLowerCase();
    return menuItems.filter(item =>
      item.name.toLowerCase().includes(lowercaseQuery) ||
      item.description.toLowerCase().includes(lowercaseQuery) ||
      item.nutrition_tags.some(tag => tag.toLowerCase().includes(lowercaseQuery))
    );
  };

  // Filter menu items by nutrition tags
  const filterByNutritionTags = (tags) => {
    if (!tags || tags.length === 0) return menuItems;
    
    return menuItems.filter(item =>
      tags.some(tag => item.nutrition_tags.includes(tag))
    );
  };

  // Load initial data
  useEffect(() => {
    const loadInitialData = async () => {
      await Promise.all([
        fetchMenuItems(),
        fetchBundles(),
        fetchTrendingItems()
      ]);
    };

    loadInitialData();
  }, []);

  // Refetch data when optimization context changes
  useEffect(() => {
    if (menuItems.length > 0) {
      fetchMenuItems();
    }
  }, [optimizationContext]);

  const value = {
    menuItems,
    bundles,
    trendingItems,
    suggestions,
    loading,
    optimizationContext,
    fetchMenuItems,
    fetchBundles,
    fetchTrendingItems,
    fetchSuggestions,
    fetchNutritionBalancedBundles,
    updateOptimizationContext,
    getMenuItemsByCategory,
    getCategories,
    searchMenuItems,
    filterByNutritionTags,
    getCurrentTimeOfDay
  };

  return (
    <MenuContext.Provider value={value}>
      {children}
    </MenuContext.Provider>
  );
}; 