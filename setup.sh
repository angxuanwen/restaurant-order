#!/bin/bash

echo "🍽️  Western Food Restaurant Ordering System Setup"
echo "=================================================="

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js v16 or higher."
    exit 1
fi

# Check if MySQL is installed
if ! command -v mysql &> /dev/null; then
    echo "❌ MySQL is not installed. Please install MySQL v8.0 or higher."
    exit 1
fi

echo "✅ Prerequisites check passed!"

# Install root dependencies
echo "📦 Installing root dependencies..."
npm install

# Install server dependencies
echo "📦 Installing server dependencies..."
cd server && npm install && cd ..

# Install client dependencies
echo "📦 Installing client dependencies..."
cd client && npm install && cd ..

# Create .env file if it doesn't exist
if [ ! -f "server/.env" ]; then
    echo "🔧 Creating environment file..."
    cp server/env.example server/.env
    echo "⚠️  Please edit server/.env with your database credentials before continuing."
    echo "   You can do this by running: nano server/.env"
    read -p "Press Enter when you've updated the .env file..."
fi

# Initialize database
echo "🗄️  Initializing database..."
cd server && npm run init-db && cd ..

echo ""
echo "🎉 Setup completed successfully!"
echo ""
echo "To start the application:"
echo "  npm run dev"
echo ""
echo "This will start:"
echo "  - Backend server on http://localhost:5000"
echo "  - Frontend client on http://localhost:3000"
echo ""
echo "Happy coding! 🚀" 