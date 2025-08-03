import React from 'react';
import { motion } from 'framer-motion';
import { Plus, Star, Leaf } from 'lucide-react';
import { useCart } from '../contexts/CartContext';

const BundleCard = ({ bundle }) => {
  const { addBundleToCart } = useCart();

  const handleAddBundleToCart = (e) => {
    e.stopPropagation();
    addBundleToCart(bundle);
  };

  const getNutritionScoreColor = (score) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  return (
    <motion.div
      whileHover={{ y: -5 }}
      className="card group overflow-hidden"
    >
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white p-4">
        <div className="flex justify-between items-start">
          <div>
            <h3 className="text-lg font-semibold mb-1">
              {bundle.name}
            </h3>
            <p className="text-blue-100 text-sm">
              {bundle.description}
            </p>
          </div>
          {bundle.discount_percentage > 0 && (
            <span className="bg-yellow-400 text-yellow-900 px-2 py-1 rounded-full text-xs font-semibold">
              {bundle.discount_percentage}% OFF
            </span>
          )}
        </div>
      </div>

      {/* Items List */}
      <div className="p-4">
        <div className="space-y-2 mb-4">
          {bundle.items?.map((item, index) => (
            <div key={index} className="flex justify-between items-center text-sm">
              <span className="text-gray-700">
                {item.name}
              </span>
              <span className="text-gray-500">
                RM {parseFloat(item.price).toFixed(2)}
              </span>
            </div>
          ))}
        </div>

        {/* Nutrition Information */}
        {bundle.nutritionInfo && (
          <div className="mb-4 p-3 bg-gray-50 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-700 flex items-center">
                <Leaf className="w-4 h-4 mr-1" />
                Nutrition Score
              </span>
              <span className={`text-sm font-semibold ${getNutritionScoreColor(bundle.nutritionInfo.score)}`}>
                {bundle.nutritionInfo.score}/100
              </span>
            </div>
            
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-600">Carbs:</span>
                <span className="font-medium">{bundle.nutritionInfo.counts.carbs}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Proteins:</span>
                <span className="font-medium">{bundle.nutritionInfo.counts.proteins}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Vegetables:</span>
                <span className="font-medium">{bundle.nutritionInfo.counts.vegetables}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Healthy:</span>
                <span className="font-medium">{bundle.nutritionInfo.counts.healthy}</span>
              </div>
            </div>

            {/* Balance Indicators */}
            <div className="flex flex-wrap gap-1 mt-2">
              {bundle.nutritionInfo.balance.hasCarbs && (
                <span className="nutrition-tag nutrition-tag-carbs text-xs">Carbs</span>
              )}
              {bundle.nutritionInfo.balance.hasProteins && (
                <span className="nutrition-tag nutrition-tag-protein text-xs">Protein</span>
              )}
              {bundle.nutritionInfo.balance.hasVegetables && (
                <span className="nutrition-tag nutrition-tag-vegetables text-xs">Veggies</span>
              )}
              {bundle.nutritionInfo.balance.isBalanced && (
                <span className="nutrition-tag nutrition-tag-healthy text-xs">Balanced</span>
              )}
            </div>
          </div>
        )}

        {/* Pricing */}
        <div className="border-t pt-4">
          <div className="space-y-1 mb-3">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Subtotal:</span>
              <span className="text-gray-700">RM {bundle.pricing.subtotal}</span>
            </div>
            
            {bundle.pricing.discountPercentage > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Discount ({bundle.pricing.discountPercentage}%):</span>
                <span className="text-green-600">-RM {bundle.pricing.discountAmount}</span>
              </div>
            )}
            
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">SST (6%):</span>
              <span className="text-gray-700">RM {bundle.pricing.sstAmount}</span>
            </div>
            
            <div className="flex justify-between text-lg font-semibold border-t pt-2">
              <span className="text-gray-900">Total:</span>
              <span className="text-green-600">RM {bundle.pricing.totalPrice}</span>
            </div>
          </div>

          {/* Add to Cart Button */}
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={handleAddBundleToCart}
            className="w-full btn-primary flex items-center justify-center"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Bundle to Cart
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
};

export default BundleCard; 