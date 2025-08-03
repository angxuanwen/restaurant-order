import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';

const CartContext = createContext();

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};

export const CartProvider = ({ children }) => {
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sstCalculation, setSstCalculation] = useState(null);

  // Load cart from localStorage on mount
  useEffect(() => {
    const savedCart = localStorage.getItem('cart');
    if (savedCart) {
      try {
        setCart(JSON.parse(savedCart));
      } catch (error) {
        console.error('Error loading cart from localStorage:', error);
        localStorage.removeItem('cart');
      }
    }
  }, []);

  // Save cart to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('cart', JSON.stringify(cart));
  }, [cart]);

  // Calculate SST whenever cart changes
  useEffect(() => {
    if (cart.length > 0) {
      calculateSST();
    } else {
      setSstCalculation(null);
    }
  }, [cart]);

  const addToCart = (item, quantity = 1) => {
    setCart(prevCart => {
      const existingItem = prevCart.find(cartItem => cartItem.id === item.id);
      
      if (existingItem) {
        return prevCart.map(cartItem =>
          cartItem.id === item.id
            ? { ...cartItem, quantity: cartItem.quantity + quantity }
            : cartItem
        );
      } else {
        return [...prevCart, { ...item, quantity }];
      }
    });
    
    toast.success(`${item.name} added to cart!`);
  };

  const removeFromCart = (itemId) => {
    setCart(prevCart => prevCart.filter(item => item.id !== itemId));
    toast.success('Item removed from cart');
  };

  const updateQuantity = (itemId, quantity) => {
    if (quantity <= 0) {
      removeFromCart(itemId);
      return;
    }
    
    setCart(prevCart =>
      prevCart.map(item =>
        item.id === itemId ? { ...item, quantity } : item
      )
    );
  };

  const clearCart = () => {
    setCart([]);
    setSstCalculation(null);
    toast.success('Cart cleared');
  };

  const calculateSST = async () => {
    try {
      const response = await axios.post('/api/orders/calculate-sst', {
        items: cart
      });
      setSstCalculation(response.data.data);
    } catch (error) {
      console.error('Error calculating SST:', error);
    }
  };

  const getCartTotal = () => {
    return cart.reduce((total, item) => total + (item.price * item.quantity), 0);
  };

  const getCartCount = () => {
    return cart.reduce((count, item) => count + item.quantity, 0);
  };

  const placeOrder = async () => {
    if (cart.length === 0) {
      toast.error('Cart is empty');
      return { success: false };
    }

    setLoading(true);
    try {
      const response = await axios.post('/api/orders', {
        items: cart
      });
      
      clearCart();
      toast.success('Order placed successfully!');
      return { success: true, orderId: response.data.data.orderId };
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to place order';
      toast.error(message);
      return { success: false, message };
    } finally {
      setLoading(false);
    }
  };

  const addBundleToCart = (bundle) => {
    bundle.items.forEach(item => {
      addToCart(item, 1);
    });
    toast.success(`${bundle.name} added to cart!`);
  };

  const value = {
    cart,
    loading,
    sstCalculation,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    getCartTotal,
    getCartCount,
    placeOrder,
    addBundleToCart
  };

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
}; 