# 🍽️ Western Food Restaurant Ordering System

A complete restaurant ordering system with dynamic menu optimization, personalized recommendations, and SST calculation. Built with React, Node.js, and MySQL.

## ✨ Features

### 🔧 Core System Features

#### 1. Dynamic Meal Bundle Suggestions
- **Personalized Recommendations**: Suggest meal bundles based on user preferences
- **Nutrition Balance**: Follow nutrition pyramid guidelines (carbs, proteins, vegetables)
- **Dietary Restrictions**: Support for vegetarian, halal, and other dietary needs
- **Smart Filtering**: Avoid disliked ingredients and allergens

#### 2. Real-Time Dynamic Menu Optimization
- **Time-based Optimization**: Different suggestions for breakfast, lunch, dinner
- **Weather Integration**: Promote appropriate items based on weather conditions
- **Popularity Tracking**: Real-time trending items based on order data
- **Dynamic Labels**: "Hot Today 🔥", "Trending Now", "Healthy Choice"

#### 3. SST Calculation Module (6% Tax)
- **Selective Application**: SST applied only to applicable menu items
- **Clear Breakdown**: Detailed SST calculation in billing summary
- **Real-time Updates**: Live calculation as items are added to cart

### 👤 Customer Account System
- **User Registration/Login**: Email/password authentication
- **Preference Management**: Set favorite flavors, dietary restrictions, disliked ingredients
- **Order History**: Track past orders and preferences
- **Personalized Recommendations**: AI-powered food suggestions

### 🥗 Nutrition Pyramid Compliance
- **Balanced Meals**: Each suggestion includes carbs, proteins, vegetables
- **Nutrition Scoring**: 0-100 score based on meal balance
- **Health Indicators**: Visual tags for healthy, vegetarian, and balanced options

## 🏗️ System Architecture

### Frontend (React)
- **Modern UI**: Beautiful, responsive design with Tailwind CSS
- **Real-time Updates**: Socket.io integration for live menu updates
- **State Management**: Context API for global state
- **Animations**: Framer Motion for smooth interactions

### Backend (Node.js + Express)
- **RESTful API**: Complete CRUD operations for all entities
- **Real-time Communication**: Socket.io for live updates
- **Authentication**: JWT-based authentication with Firebase support
- **Dynamic Optimization**: Rules engine for menu suggestions

### Database (MySQL)
- **Users**: Customer profiles and preferences
- **Menu Items**: Complete western food menu with nutrition tags
- **Orders**: Order tracking with SST calculations
- **Bundles**: Pre-configured meal combinations
- **Feedback**: User ratings and comments

## 🚀 Quick Start

### Prerequisites
- Node.js (v16 or higher)
- MySQL (v8.0 or higher)
- npm or yarn

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd restaurant-order
   ```

2. **Install dependencies**
   ```bash
   # Install root dependencies
   npm install
   
   # Install server dependencies
   cd server && npm install
   
   # Install client dependencies
   cd ../client && npm install
   ```

3. **Database Setup**
   ```bash
   # Create MySQL database
   mysql -u root -p
   CREATE DATABASE restaurant_db;
   EXIT;
   
   # Copy environment file
   cd server
   cp env.example .env
   
   # Edit .env with your database credentials
   nano .env
   ```

4. **Initialize Database**
   ```bash
   cd server
   npm run init-db
   ```

5. **Start the Application**
   ```bash
   # From root directory
   npm run dev
   ```

   This will start:
   - Backend server on http://localhost:5000
   - Frontend client on http://localhost:3000

## 📋 Menu Items Included

### Appetizers
- Bruschetta (RM 8.50)
- Garlic Bread (RM 6.00)
- Caesar Salad (RM 12.00)

### Main Courses
- Classic Beef Burger (RM 18.00)
- Grilled Chicken Breast (RM 22.00)
- Spaghetti Carbonara (RM 20.00)
- Grilled Salmon (RM 28.00)
- Beef Steak (RM 35.00)
- Margherita Pizza (RM 16.00)

### Sides
- French Fries (RM 7.00)
- Onion Rings (RM 8.00)
- Mashed Potatoes (RM 6.00)

### Beverages
- Coca Cola (RM 4.00) - No SST
- Orange Juice (RM 5.00) - No SST
- Coffee (RM 4.50) - No SST
- Iced Tea (RM 4.00) - No SST

### Desserts
- Chocolate Cake (RM 9.00)
- Cheesecake (RM 10.00)
- Apple Pie (RM 8.50)

## 🍽️ Pre-configured Bundles

1. **Classic Combo** (10% off)
   - Beef Burger + French Fries + Coca Cola

2. **Healthy Choice** (8% off)
   - Grilled Chicken + Caesar Salad + Orange Juice

3. **Italian Feast** (12% off)
   - Spaghetti Carbonara + Garlic Bread + Coffee

4. **Sweet Ending** (5% off)
   - Chocolate Cake + Coffee

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/verify` - Verify JWT token

### Menu
- `GET /api/menu` - Get all menu items with optimization
- `GET /api/menu/category/:category` - Get items by category
- `GET /api/menu/trending` - Get trending items
- `GET /api/menu/suggestions` - Get personalized suggestions

### Bundles
- `GET /api/bundles` - Get all bundles
- `GET /api/bundles/suggestions` - Get personalized bundle suggestions
- `GET /api/bundles/nutrition-balanced` - Get nutrition-balanced bundles
- `POST /api/bundles/custom` - Create custom bundle

### Orders
- `POST /api/orders` - Create new order
- `GET /api/orders/user/:userId` - Get user orders
- `GET /api/orders/:orderId` - Get specific order
- `PATCH /api/orders/:orderId/status` - Update order status
- `POST /api/orders/calculate-sst` - Calculate SST for items

### Users
- `GET /api/users/profile/:userId` - Get user profile
- `PUT /api/users/preferences/:userId` - Update preferences
- `GET /api/users/orders/:userId` - Get user order history
- `GET /api/users/favorites/:userId` - Get user favorites
- `GET /api/users/recommendations/:userId` - Get personalized recommendations

## 🎨 UI Features

### Dynamic Menu Display
- **Category Filtering**: Filter by appetizer, main, dessert, beverage, side
- **Search Functionality**: Search by name, description, or nutrition tags
- **Real-time Labels**: Dynamic badges for trending, healthy, and special items
- **Responsive Design**: Works perfectly on desktop, tablet, and mobile

### Shopping Cart
- **Real-time SST Calculation**: Live SST breakdown as items are added
- **Quantity Management**: Easy quantity adjustment with +/- buttons
- **Bundle Support**: Add entire bundles to cart with one click
- **Order Summary**: Clear breakdown of subtotal, SST, and total

### User Experience
- **Smooth Animations**: Framer Motion for delightful interactions
- **Toast Notifications**: Real-time feedback for user actions
- **Loading States**: Beautiful loading spinners and skeletons
- **Error Handling**: Graceful error messages and fallbacks

## 🔒 Security Features

- **JWT Authentication**: Secure token-based authentication
- **Password Hashing**: bcrypt for password security
- **CORS Protection**: Configured for production security
- **Rate Limiting**: API rate limiting to prevent abuse
- **Input Validation**: Comprehensive input sanitization

## 📊 Real-time Features

- **Live Menu Updates**: Menu changes reflect immediately across all clients
- **Order Tracking**: Real-time order status updates
- **Popularity Tracking**: Item popularity updates based on orders
- **Socket.io Integration**: WebSocket connections for live updates

## 🧪 Testing

```bash
# Run frontend tests
cd client
npm test

# Run backend tests (when implemented)
cd server
npm test
```

## 🚀 Deployment

### Production Setup

1. **Environment Variables**
   ```bash
   NODE_ENV=production
   DB_HOST=your-production-db-host
   DB_USER=your-production-db-user
   DB_PASSWORD=your-production-db-password
   JWT_SECRET=your-production-jwt-secret
   ```

2. **Build Frontend**
   ```bash
   cd client
   npm run build
   ```

3. **Start Production Server**
   ```bash
   cd server
   npm start
   ```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

For support, email info@westernfood.com or create an issue in the repository.

---

**Built with ❤️ for food lovers everywhere** 