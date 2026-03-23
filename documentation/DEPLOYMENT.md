# Deployment Guide

## Prerequisites

- **Docker & Docker Compose**: For MQTT broker
- **Node.js 16+**: For backend server (npm)
- **PlatformIO**: For ESP32 firmware compilation (`pio` CLI or VS Code extension)
- **Serial USB driver**: For ESP32 upload
- **Wifi network**: With ESP32 access (IoT VLAN)

## Step-by-Step Deployment

### Phase 1: MQTT Broker Deployment

#### 1a. Generate MQTT Passwords

```bash
# Generate hashed password for ESP32 nodes (password: iot_password)
docker run --rm -it eclipse-mosquitto mosquitto_passwd -b /dev/stdin esp32_node1 iot_password

# Copy the output hash to mqtt-broker/config/passwd.txt
# Repeat for node2, node3, node4, node5
# Then generate dashboard client hash (password: iot_password_dashboard)
```

Or use pre-generated hashes in the project (for development).

#### 1b. Start Docker Broker

```bash
cd mqtt-broker
docker-compose up -d

# Verify container is running
docker ps | grep iot-mqtt-broker

# Check logs
docker logs -f iot-mqtt-broker
```

#### 1c. Test Mosquitto Connectivity

```bash
# Test TCP connection (external)
mosquitto_pub -h 192.168.100.10 -p 1883 \
  -u dashboard_client -P iot_password_dashboard \
  -t test/hello -m "Connected!"

# Subscribe to test topic
mosquitto_sub -h 192.168.100.10 -u dashboard_client \
  -P iot_password_dashboard -t "test/#"

# Expected: "Connected!" message arrives
```

**Troubleshoot**:
- If connection refused: Check firewall allows port 1883
- If auth fails: Verify credentials in passwd.txt
- If logs show errors: `docker logs iot-mqtt-broker`

---

### Phase 2: ESP32 Firmware Deployment

#### 2a. Configure Firmware

Edit `esp32-firmware/include/config.h`:

```cpp
#define WIFI_SSID "IoT-VLAN"              // Your SSID
#define WIFI_PASSWORD "your_password"      // WiFi password
#define MQTT_BROKER_IP "192.168.100.10"   // Broker IP on management VLAN
#define MQTT_PASSWORD "iot_password"       // Same as hashed in passwd.txt
```

#### 2b. Compile Firmware (All 5 nodes)

```bash
cd esp32-firmware

# Build all environments
pio run -e node1
pio run -e node2
pio run -e node3
pio run -e node4
pio run -e node5

# Output: .pio/build/nodeX/firmware.bin for each
```

**Troubleshoot**:
- If build fails: Check PlatformIO is installed (`pio --version`)
- Missing libraries: `pio pkg install` auto-downloads
- Board not recognized: Install `esp32` framework

#### 2c. Upload to ESP32 Hardware

Connect first ESP32 via USB:

```bash
# List available serial ports
pio device list

# Upload node1 firmware
pio run -e node1 -t upload

# Monitor serial output
pio device monitor -e node1 -b 115200

# Expected output:
# ========================================
# ESP32 IoT Node Starting Up
# ========================================
# Node ID: 1
# Connecting to WiFi...
# WiFi connected! IP: 192.168.1.100
# Attempting MQTT connection...
# Connected to MQTT broker!
```

Repeat for nodes 2-5 (one at a time).

**Troubleshoot**:
- Upload fails: Check USB cable, try different port
- WiFi won't connect: Verify SSID and password
- MQTT connection fails: Check broker IP and network routing

---

### Phase 3: Web Dashboard Backend Deployment

#### 3a. Install Dependencies

```bash
cd web-dashboard
npm install

# Verify installation
npm list
```

#### 3b. Configure Environment (Optional)

Create `.env` file to override defaults:

```
PORT=3000
MQTT_BROKER_URL=mqtt://192.168.100.10:1883
MQTT_USERNAME=dashboard_client
MQTT_PASSWORD=iot_password_dashboard
```

#### 3c. Start Backend Server

```bash
npm start

# Expected output:
# ========================================
# IoT Web Dashboard Server Running
# ========================================
# HTTP Server: http://localhost:3000
# MQTT Broker: mqtt://192.168.100.10:1883
# MQTT User: dashboard_client
# ========================================
```

#### 3d. Verify Backend Connectivity

```bash
# Test REST API
curl http://localhost:3000/api/status

# Expected JSON response:
# {
#   "mqtt_connected": true,
#   "websocket_clients": 0,
#   "timestamp": 1677000000000
# }
```

**Troubleshoot**:
- Port 3000 already in use: Kill process or change PORT in .env
- MQTT connection fails: Verify broker IP and network
- Cannot find modules: Run `npm install` again

---

### Phase 4: Web Dashboard Frontend Access

#### 4a. Open Dashboard

Navigate to `http://localhost:3000` in a web browser.

#### 4b. Verify Data Flow

You should see:
- ✅ Header badge: "MQTT Connected" (green)
- ✅ 5 node cards (Node 1–5)
- ✅ Real-time telemetry updating every 2 seconds
- ✅ LED indicators (OFF/ON)
- ✅ "Toggle Relay" buttons

#### 4c. Test Control Flow

1. Click "Toggle Relay" on Node 1
2. Observe:
   - Button shows "Sending..." briefly
   - Check ESP32 #1 serial monitor: Should show `LED toggled to: ON`
   - Node 1 card LED indicator should turn yellow (ON)
   - Next telemetry update will reflect new state

**Troubleshoot**:
- Cards show "--" for values: Check ESP32 is publishing telemetry
- MQTT shows "Disconnected": Backend cannot reach broker
- Button click doesn't toggle: Check broker logs for ACL denial
- No data updates: Check WebSocket connection in browser DevTools

---

## Verification Checklist

### All Components Running

- [ ] Mosquitto broker: `docker ps | grep iot-mqtt-broker`
- [ ] At least one ESP32 connected and publishing telemetry
- [ ] Node.js backend: `npm start` running on port 3000
- [ ] Browser dashboard loads: `http://localhost:3000`

### Data Flow

- [ ] Dashboard receives telemetry from ESP32 (temp, voltage update every 2 sec)
- [ ] Relay button click on dashboard → ESP32 LED toggles → Dashboard shows new state
- [ ] Dashboard header shows "MQTT Connected" badge
- [ ] Browser console (F12) shows no errors

### Performance

- [ ] Telemetry latency: < 3 seconds from ESP32 publish to dashboard display
- [ ] Dashboard updates smoothly (no stuttering)
- [ ] Relay button response: < 5 seconds for round-trip
- [ ] No memory leaks after 5+ minutes

---

## Production Deployment

### Recommended Changes

1. **Enable TLS/SSL**:
   - Add self-signed certs to Mosquitto
   - Configure backend WebSocket with WSS
   - Update connection URLs to mqtts:// and wss://

2. **Add Authentication**:
   - Implement JWT or OAuth2 on dashboard
   - Add login screen with user roles

3. **Add Database**:
   - Deploy PostgreSQL for persistent storage
   - Log telemetry to database for historical analysis
   - Add retention policy (e.g., keep 30 days)

4. **Add Monitoring**:
   - Deploy Prometheus for metrics collection
   - Add Grafana for visualization and alerting
   - Monitor ESP32 uptime, signal strength, error rates

5. **High Availability**:
   - Deploy multiple backend instances behind load balancer
   - Deploy Mosquitto in cluster mode with NB (Network Bridge)
   - Use Redis for session management

6. **Container Orchestration**:
   - Move broker and backend to Kubernetes
   - Use ConfigMaps for configuration
   - Implement scaling policies

---

## Troubleshooting Matrix

| Issue | Cause | Solution |
|-------|-------|----------|
| ESP32 won't connect to WiFi | Wrong SSID/password | Update config.h, recompile |
| ESP32 connects WiFi but not MQTT | Wrong broker IP | Verify MQTT_BROKER_IP in config.h |
| Dashboard shows no data | Telemetry not publishing | Check ESP32 serial monitor for MQTT errors |
| Dashboard button doesn't work | ACL denial | Check acl.conf allows dashboard user write access |
| Backend won't start | Port 3000 in use | Kill process or change PORT in .env |
| WebSocket connection fails | CORS issue | Check Socket.io cors settings in server.js |
| High latency (>10 sec) | Network congestion | Check WiFi signal strength on ESP32 |

---

## Backup & Recovery

### Backup Broker Configuration

```bash
# Backup everything
tar -czf mqtt-broker-backup.tar.gz mqtt-broker/

# Store in safe location
mv mqtt-broker-backup.tar.gz /backup/
```

### Restore Broker

```bash
cd /path/to/project
tar -xzf /backup/mqtt-broker-backup.tar.gz
docker-compose up -d
```

### Re-flash ESP32

```bash
# If firmware corrupts, erase and re-flash
esptool.py --chip esp32 --port /dev/ttyUSB0 erase_flash
pio run -e node1 -t upload
```

---

## Performance Tips

1. **WiFi Signal**: Place ESP32 near router (> -70 dBm signal)
2. **Network Load**: If dashboard lags, reduce update frequency in server.js `EMIT_INTERVAL`
3. **Node Limit**: Test with up to 10 nodes before scaling beyond
4. **Broker CPU**: Monitor with `docker stats iot-mqtt-broker`

---

## Support

For issues or questions:
1. Check broker logs: `docker logs iot-mqtt-broker`
2. Check backend logs: Terminal where `npm start` runs
3. Check ESP32 logs: Serial monitor at 115200 baud
4. Enable debug in frontend: Browser DevTools Console (F12)
