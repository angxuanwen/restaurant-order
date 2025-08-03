import React from 'react';
import { motion } from 'framer-motion';
import { Plus, Star } from 'lucide-react';
import { useCart } from '../contexts/CartContext';

const MenuItemCard = ({ item }) => {
  const { addToCart } = useCart();

  const handleAddToCart = (e) => {
    e.stopPropagation();
    addToCart(item, 1);
  };

  const getNutritionTagClass = (tag) => {
    switch (tag) {
      case 'carbs':
        return 'nutrition-tag-carbs';
      case 'protein':
        return 'nutrition-tag-protein';
      case 'vegetables':
        return 'nutrition-tag-vegetables';
      case 'vegetarian':
        return 'nutrition-tag-vegetarian';
      case 'healthy':
        return 'nutrition-tag-healthy';
      default:
        return 'nutrition-tag-carbs';
    }
  };

  return (
    <motion.div
      whileHover={{ y: -5 }}
      className="menu-item-card group"
    >
      {/* Image */}
      <div className="relative overflow-hidden">
        <img
          src={item.image_url || '/images/placeholder-food.jpg'}
          alt={item.name}
          className="menu-item-image group-hover:scale-105 transition-transform duration-300"
          onError={(e) => {
            e.target.src = '/images/placeholder-food.jpg';
          }}
        />
        
        {/* Labels */}
        <div className="absolute top-2 left-2 flex flex-wrap gap-1">
          {item.labels?.map((label, index) => (
            <span
              key={index}
              className="badge badge-primary text-xs px-2 py-1"
            >
              {label}
            </span>
          ))}
          
          {item.is_sst_applicable && (
            <span className="sst-badge">
              SST 6%
            </span>
          )}
          
          {item.trending && (
            <span className="trending-badge">
              🔥 Trending
            </span>
          )}
          
          {item.nutrition_tags?.includes('healthy') && (
            <span className="healthy-badge">
              Healthy
            </span>
          )}
        </div>

        {/* Popularity Score */}
        {item.popularity_score > 0 && (
          <div className="absolute top-2 right-2 bg-black bg-opacity-50 text-white px-2 py-1 rounded-full text-xs flex items-center">
            <Star className="w-3 h-3 mr-1 fill-current" />
            {item.popularity_score}
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-4">
        <div className="flex justify-between items-start mb-2">
          <h3 className="text-lg font-semibold text-gray-900 group-hover:text-blue-600 transition-colors duration-200">
            {item.name}
          </h3>
          <span className="price">
            RM {parseFloat(item.price).toFixed(2)}
          </span>
        </div>

        <p className="text-gray-600 text-sm mb-3 line-clamp-2">
          {item.description}
        </p>

        {/* Nutrition Tags */}
        <div className="flex flex-wrap mb-4">
          {item.nutrition_tags?.map((tag, index) => (
            <span
              key={index}
              className={`nutrition-tag ${getNutritionTagClass(tag)}`}
            >
              {tag}
            </span>
          ))}
        </div>

        {/* Add to Cart Button */}
        <motion.button
          whileTap={{ scale: 0.95 }}
          onClick={handleAddToCart}
          className="w-full btn-primary flex items-center justify-center"
        >
          <Plus className="w-4 h-4 mr-2" />
          Add to Cart
        </motion.button>
      </div>
    </motion.div>
  );
};

export default MenuItemCard; 