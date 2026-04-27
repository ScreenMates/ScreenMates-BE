#!/bin/bash
# ============================================
# Watch&Match Server - Linux Mint Deploy Script
# ============================================

set -e

echo "🚀 Watch&Match Server Deployment"
echo "================================="

# Check Docker
if ! command -v docker &> /dev/null; then
    echo "❌ Docker not found. Installing..."
    sudo apt-get update
    sudo apt-get install -y docker.io docker-compose
    sudo systemctl start docker
    sudo systemctl enable docker
    sudo usermod -aG docker $USER
    echo "✅ Docker installed. You may need to log out and back in for group changes."
fi

# Check docker-compose
if ! command -v docker-compose &> /dev/null; then
    echo "❌ docker-compose not found. Installing..."
    sudo apt-get install -y docker-compose
fi

# Create .env if not exists
if [ ! -f .env ]; then
    echo "📝 Creating .env from .env.example..."
    cp .env.example .env
    
    # Generate random JWT secret
    JWT_SECRET=$(openssl rand -base64 32)
    sed -i "s|change_this_to_a_strong_random_secret|${JWT_SECRET}|g" .env
    
    echo "⚠️  Please edit .env to set your desired configuration."
    echo "   Current .env contents:"
    cat .env
    echo ""
fi

# Build and start
echo "🔨 Building containers..."
docker-compose build

echo "🚀 Starting services..."
docker-compose up -d

# Wait for health
echo "⏳ Waiting for server to be ready..."
for i in {1..30}; do
    if curl -sf http://localhost:3000/health > /dev/null 2>&1; then
        echo "✅ Server is healthy!"
        break
    fi
    sleep 2
done

echo ""
echo "================================="
echo "✅ Deployment Complete!"
echo ""
echo "Server: http://$(hostname -I | awk '{print $1}'):3000"
echo "Health: http://$(hostname -I | awk '{print $1}'):3000/health"
echo ""
echo "Commands:"
echo "  docker-compose logs -f app   # View logs"
echo "  docker-compose restart app   # Restart server"
echo "  docker-compose down          # Stop all"
echo "================================="
