# Quick Start Guide - IoT Capstone Project

**Fastest path to getting your system running (5-10 minutes)**

## 1. Start MQTT Broker (2 minutes)

```bash
cd mqtt-broker
docker-compose up -d
echo "✓ Broker running on port 1883 & 9001"
```

## 2. Prepare ESP32 (1 minute)

Edit `esp32-firmware/include/config.h`:
```cpp
#define WIFI_SSID "YOUR_SSID"           # Change this
#define WIFI_PASSWORD "YOUR_PASSWORD"   # Change this  
#define MQTT_BROKER_IP "192.168.100.10" # Change to broker IP
```

## 3. Compile & Flash ESP32 (3-5 minutes)

```bash
cd esp32-firmware

# For first board (Node 1)
pio run -e node1 -t upload
pio device monitor -e node1 -b 115200

# Watch serial output for:
# "WiFi connected! IP: ..."
# "Connected to MQTT broker!"
```

## 4. Start Web Dashboard (1 minute)

In new terminal:
```bash
cd web-dashboard
npm install
npm start
```

## 5. Open Browser

Navigate to: **http://localhost:3000**

✅ You should see:
- Header badge: "MQTT Connected" (green)
- 5 node cards
- Relay buttons
- Real-time updates every 2 seconds

## 6. Test Control Flow

1. Click "Toggle Relay" on Node 1
2. Check ESP32 serial output: Should show `LED toggled`
3. Node 1 card LED should turn yellow (ON)

---

## Repeat for Additional Nodes

For Node 2-5:
```bash
cd esp32-firmware
pio run -e node2 -t upload
pio device monitor -e node2 -b 115200
```

Dashboard automatically shows new nodes.

---

## Troubleshooting (3 common issues)

### "MQTT Disconnected" badge
```bash
# Check broker is running
docker ps | grep iot-mqtt-broker

# If not:
cd mqtt-broker && docker-compose up -d
```

### ESP32 won't connect to WiFi
- Check WIFI_SSID and WIFI_PASSWORD in config.h
- Verify ESP32 is on correct VLAN
- Check serial monitor for errors

### Relay button doesn't work
- Check ESP32 serial monitor for: "MQTT message received"
- If no message: Broker ACL might deny access
- Check: `docker logs iot-mqtt-broker | grep acl`

---

## What's Happening (Architecture in 1 minute)

```
ESP32 publishes temperature & voltage every 2 seconds
        ↓ (MQTT)
   Mosquitto Broker ← No database, just real-time routing
        ↓ (MQTT)
  Node.js Backend ← Receives data, caches it
        ↓ (WebSocket)
   Browser Dashboard ← Shows 5 cards, updates live
```

When you click a button:
```
Browser clicks "Toggle Relay"
        ↓ (WebSocket)
  Node.js Backend
        ↓ (MQTT publish)
   Mosquitto Broker
        ↓ (MQTT subscribe)
     ESP32 LED ← Toggles on/off
```

---

## Next Steps (After Getting It Running)

- [ ] Deploy to remaining 4 ESP32 boards
- [ ] Add database for historical data (optional)
- [ ] Enable TLS/SSL for production
- [ ] Deploy behind load balancer for HA
- [ ] Add user authentication
- [ ] Add Grafana for analytics

---

## Common Commands

```bash
# View broker logs
docker logs -f iot-mqtt-broker

# View backend logs (during npm start)
# Look at terminal where you ran "npm start"

# View ESP32 logs
# Open serial monitor during upload
pio device monitor -e node1 -b 115200

# Test MQTT manually
mosquitto_pub -h localhost -u dashboard_client \
  -P iot_password_dashboard -t test -m "hello"

# Restart broker
docker-compose restart

# Stop everything
docker-compose down
npm stop  # (Ctrl+C in terminal)
```

---

**You're ready to go! Good luck with your capstone project! 🚀**
