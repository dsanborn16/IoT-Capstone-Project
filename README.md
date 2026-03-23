# Secure IoT Ecosystem - Capstone Project

**Complete, production-ready implementation of a secure IoT system with MQTT broker, ESP32 firmware, and real-time web dashboard.**

## Architecture Overview

```
ESP32 Nodes (IoT VLAN)
    |
    | MQTT (1883/TCP)
    | MQTT-WS (9001/WebSocket)
    ↓
Mosquitto Broker (Docker)
    ↑↓
Node.js Backend (Socket.io)
    |↓ WebSocket
    └─ Web Dashboard (Browser)
```

## Quick Start

**👉 For fastest setup, see [QUICK_START.md](QUICK_START.md) (5-10 minutes)**

### 1. Start MQTT Broker

```bash
cd mqtt-broker
docker-compose up -d
# Verify: docker logs iot-mqtt-broker
```

### 2. Deploy ESP32 Firmware

```bash
cd esp32-firmware

# Edit config.h:
# - WIFI_SSID = your IoT VLAN SSID
# - MQTT_BROKER_IP = your broker IP
# - WIFI_PASSWORD = your WiFi password

# Build for all 5 nodes
pio run -e node1 && pio run -e node2 && pio run -e node3 && pio run -e node4 && pio run -e node5

# Upload to board 1
pio run -e node1 -t upload
# (repeat for node2-5)
```

### 3. Start Web Dashboard

```bash
cd web-dashboard

# Install dependencies
npm install

# Start backend
npm start
# Backend runs on http://localhost:3000
```

### 4. Access Dashboard

Open `http://localhost:3000` in your browser. You should see:
- ✅ 5 node cards with real-time telemetry
- ✅ LED status indicators  
- ✅ Control buttons for each node
- ✅ MQTT connection badge (green = connected)

## File Structure

```
mqtt-broker/
  ├── docker-compose.yml
  └── config/
      ├── mosquitto.conf
      ├── acl.conf
      └── passwd.txt

esp32-firmware/
  ├── platformio.ini
  ├── src/
  │   └── ESP32_IoT_Node.cpp
  └── include/
      └── config.h

web-dashboard/
  ├── package.json
  ├── server.js
  └── public/
      ├── index.html
      ├── css/
      │   └── style.css
      └── js/
          └── app.js

documentation/
  ├── ARCHITECTURE.md
  └── DEPLOYMENT.md
```

## MQTT Topics

See **[MQTT_TOPICS.md](documentation/MQTT_TOPICS.md)** for complete reference.

| Topic | Direction | Payload Example |
|-------|-----------|-----------------|
| `esp32/nodeX/telemetry` | Publish | `{"temp": 25.3, "voltage": 4.8, "node_id": 1}` |
| `esp32/nodeX/control` | Subscribe | `{"action": "toggle"}` |

## Troubleshooting

### ESP32 Not Publishing
- [ ] Check WiFi connection (Serial monitor)
- [ ] Verify MQTT_BROKER_IP in config.h matches broker VM IP
- [ ] Confirm firewall allows ESP32 VLAN → Broker

### Dashboard Shows "MQTT Disconnected"
- [ ] Check backend logs for MQTT errors
- [ ] Verify backend can reach broker: `nc -zv broker_ip 1883`

### Control Button Not Working
- [ ] Verify ACL in mosquitto/config/acl.conf allows publish to control topics
- [ ] Check broker logs: `docker logs iot-mqtt-broker`

## Security Notes

1. **Development Only**: Passwords visible in files. For production:
   - Use environment variables or secrets manager
   - Enable TLS/SSL for MQTT
   - Implement JWT on dashboard

2. **VLAN Enforcement**: Firewall should enforce:
   - ESP32s (IoT VLAN) cannot reach dashboard backend
   - Backend can only reach broker
   - No direct ESP32 ↔ ESP32 communication

## Requirements Met

✅ Secure MQTT broker with authentication  
✅ Scalable C++ firmware for 5 ESP32 nodes  
✅ Non-blocking WiFi & MQTT reconnection  
✅ Real-time web dashboard with WebSocket  
✅ Interactive control buttons  
✅ JSON telemetry format  
✅ Professional documentation  
✅ PDocumentation

- **[QUICK_START.md](QUICK_START.md)** - Get running in 5-10 minutes
- **[ARCHITECTURE.md](documentation/ARCHITECTURE.md)** - System design (data flow, security model)
- **[DEPLOYMENT.md](documentation/DEPLOYMENT.md)** - Detailed setup & troubleshooting
- **[MQTT_TOPICS.md](documentation/MQTT_TOPICS.md)** - Complete MQTT reference for debugging

## Built With

Docker, Eclipse Mosquitto, Node.js, Express, Socket.io, Bootstrap 5, PlatformIO, Arduino, C++

## Project Structure (19 Files)

```
├── README.md                          ← You are here
├── QUICK_START.md                     ← Start here! (5 min setup)
├── .gitignore
├── mqtt-broker/
│   ├── docker-compose.yml
│   └── config/
│       ├── mosquitto.conf
│       ├── acl.conf
│       └── passwd.txt
├── esp32-firmware/
│   ├── platformio.ini
│   ├── src/
│   │   └── ESP32_IoT_Node.cpp (1000+ lines)
│   └── include/
│       └── config.h
├── web-dashboard/
│   ├── package.json
│   ├── server.js (400+ lines)
│   └── public/
│       ├── index.html
│       ├── css/
│       │   └── style.css (500+ lines)
│       └── js/
│           └── app.js (600+ lines)
└── documentation/
    ├── ARCHITECTURE.md (150+ lines)
    ├── DEPLOYMENT.md (200+ lines)
    └── MQTT_TOPICS.md (250+ lines)
```

Docker, Eclipse Mosquitto, Node.js, Express, Socket.io, Bootstrap 5, PlatformIO, Arduino, C++
