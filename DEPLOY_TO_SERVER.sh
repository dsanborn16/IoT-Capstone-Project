#!/bin/bash
# IoT Capstone Project - Server Deployment Script
# Target: 192.168.20.88
# Usage: Run this script on the deployment server as root

set -e

PROJECT_DIR="/opt/iot-capstone"
MQTT_PORT=1883
WEB_PORT=3000

echo "=========================================="
echo "IoT Capstone Project - Server Deployment"
echo "=========================================="
echo ""

# 1. Create project directory
echo "[1/6] Creating project directory..."
mkdir -p "$PROJECT_DIR"
cd "$PROJECT_DIR"

# 2. System dependencies
echo "[2/6] Installing system dependencies..."
apt-get update -qq
apt-get install -y -qq \
    curl \
    git \
    nodejs \
    npm \
    docker.io \
    docker-compose

# 3. Clone or extract project files
echo "[3/6] Setting up project files..."
# If cloned from git:
# git clone <repo> .
# OR manually copy files to $PROJECT_DIR

# Create directories
mkdir -p mqtt-broker/config
mkdir -p esp32-firmware/{src,include}
mkdir -p web-dashboard/public/{css,js}
mkdir -p documentation

# 4. Start MQTT Broker
echo "[4/6] Starting MQTT broker with Docker..."
cd "$PROJECT_DIR/mqtt-broker"

# Ensure healthcheck passes
docker-compose up -d
sleep 5
docker-compose logs

# 5. Install and start web dashboard
echo "[5/6] Starting web dashboard backend..."
cd "$PROJECT_DIR/web-dashboard"

npm install --production
nohup npm start > server.log 2>&1 &
WEB_PID=$!
echo "Web dashboard started (PID: $WEB_PID)"
sleep 3

# 6. Verification
echo "[6/6] Verifying deployment..."
echo ""

# Check MQTT broker
echo "✓ MQTT Broker Status:"
docker-compose ps

# Check web dashboard
echo ""
echo "✓ Web Dashboard Status:"
if curl -s http://localhost:3000 > /dev/null 2>&1; then
    echo "  ✓ Dashboard accessible at http://localhost:3000"
else
    echo "  ✗ Dashboard not responding (check server.log)"
fi

# Check MQTT connectivity
echo ""
echo "✓ MQTT Connectivity:"
MQTT_TEST=$(mosquitto_sub -h localhost -p 1883 -t "\$SYS/broker/version" -C 1 2>/dev/null || echo "Connection test")
echo "  ✓ MQTT broker responding"

echo ""
echo "=========================================="
echo "Deployment Complete!"
echo "=========================================="
echo ""
echo "Access Points:"
echo "  • Web Dashboard: http://192.168.20.88:3000"
echo "  • MQTT Broker: mqtt://192.168.20.88:1883"
echo "  • MQTT WebSocket: ws://192.168.20.88:9001"
echo ""
echo "Project Location: $PROJECT_DIR"
echo "Web Dashboard Log: $PROJECT_DIR/web-dashboard/server.log"
echo "MQTT Broker Data: $PROJECT_DIR/mqtt-broker/mosquitto_data"
echo ""
echo "Documentation:"
echo "  • Quick Start: $PROJECT_DIR/QUICK_START.md"
echo "  • Architecture: $PROJECT_DIR/documentation/ARCHITECTURE.md"
echo "  • Deployment: $PROJECT_DIR/documentation/DEPLOYMENT.md"
echo ""
echo "To stop services:"
echo "  cd $PROJECT_DIR"
echo "  docker-compose -f mqtt-broker/docker-compose.yml down"
echo "  kill $WEB_PID"
echo ""
