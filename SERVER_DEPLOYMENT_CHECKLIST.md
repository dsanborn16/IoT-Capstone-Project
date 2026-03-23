# Manual Deployment Checklist for 192.168.20.88

## Overview
This checklist guides manual deployment of the IoT Capstone project to the webserver at 192.168.20.88 when automated SSH deployment is not available.

## Pre-Deployment Requirements
- [ ] Server: 192.168.20.88 is accessible and running Linux (Ubuntu/Debian recommended)
- [ ] Server has sudo/root access available
- [ ] Network connectivity between deployment machine and 192.168.20.88
- [ ] Required ports available on server:
  - [ ] Port 1883 (MQTT TCP)
  - [ ] Port 9001 (MQTT WebSocket)
  - [ ] Port 3000 (Web Dashboard)

## Step 1: Transfer Project Files

**Option A: Manual Transfer (if SSH unavailable)**
1. [ ] Create compressed archive of entire project folder: `IoT-Capstone-Project.zip`
2. [ ] Transfer via USB drive, network share, or SCP to `/opt/` on server
3. [ ] Extract: `unzip IoT-Capstone-Project.zip -d /opt/iot-capstone/`

**Option B: Git Clone (if repository is available)**
```bash
cd /opt
git clone <repository-url> iot-capstone
cd iot-capstone
```

**Option C: Manual File Creation (fallback)**
- [ ] Create directory structure manually on server
- [ ] Copy `mqtt-broker/` configuration files
- [ ] Copy `web-dashboard/` application files
- [ ] Copy `esp32-firmware/` (reference/documentation)
- [ ] Copy `documentation/` files

## Step 2: Install System Dependencies

SSH to server and run:
```bash
ssh root@192.168.20.88
sudo apt-get update -qq
sudo apt-get install -y curl git nodejs npm docker.io docker-compose
```

Verify installations:
- [ ] Node.js: `node --version` (should be v14+)
- [ ] npm: `npm --version` (should be v6+)
- [ ] Docker: `docker --version` (should be v20+)
- [ ] Docker Compose: `docker-compose --version` (should be v1.2+)

## Step 3: Deploy MQTT Broker

```bash
cd /opt/iot-capstone/mqtt-broker
docker-compose up -d
docker-compose logs
```

Verify MQTT broker is running:
- [ ] `docker ps | grep mosquitto` shows running container
- [ ] `docker-compose ps` shows healthy status
- [ ] Port 1883 listening: `netstat -tlnp | grep 1883`
- [ ] Port 9001 listening: `netstat -tlnp | grep 9001`

Test MQTT connectivity:
```bash
mosquitto_sub -h localhost -p 1883 -t '$SYS/broker/version' -C 1
```

## Step 4: Deploy Web Dashboard Backend

```bash
cd /opt/iot-capstone/web-dashboard
npm install --production
nohup npm start > server.log 2>&1 &
```

Verify backend is running:
- [ ] Check logs: `tail -f server.log`
- [ ] Test HTTP endpoint: `curl http://192.168.20.88:3000`
- [ ] Dashboard loads successfully

## Step 5: Verify Complete Deployment

Test all components:
```bash
# 1. MQTT Broker health
curl -v telnet://localhost:1883

# 2. Web Dashboard accessibility
curl http://localhost:3000

# 3. Socket.io connection
# Visit http://192.168.20.88:3000 in browser and check console for connection

# 4. MQTT message publishing (simulate ESP32)
mosquitto_pub -h localhost -t "sensor/node1/telemetry" -m '{"temp":25.5,"voltage":5.0}'
```

## Step 6: Post-Deployment Configuration

- [ ] Set up firewall rules to allow ports 1883, 9001, 3000 from intended networks
- [ ] Configure VLAN segmentation (if using OPNsense firewall):
  - MQTT broker on VLAN for IoT devices
  - Web dashboard on VLAN for management
- [ ] Set up monitoring/alerting for service health
- [ ] Configure backups for MQTT persistence data

## Step 7: ESP32 Node Deployment (Optional - Separate Process)

Follow `documentation/DEPLOYMENT.md` section "ESP32 Firmware Deployment" to:
1. [ ] Install PlatformIO
2. [ ] Build firmware for each node variant
3. [ ] Program ESP32 boards with appropriate node configuration
4. [ ] Configure WiFi credentials on each node
5. [ ] Verify telemetry appears in web dashboard

## Access Points After Deployment

**Web Dashboard:**
- URL: http://192.168.20.88:3000
- Features: Real-time telemetry, relay controls, MQTT status

**MQTT Broker:**
- TCP: mqtt://192.168.20.88:1883
- WebSocket: ws://192.168.20.88:9001
- Credentials: See `mqtt-broker/config/passwd.txt`

**SSH Terminal Access:**
- Host: 192.168.20.88
- User: root
- Command: `ssh root@192.168.20.88`

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Docker can't access ports | Check firewall: `sudo ufw status`, allow ports with `ufw allow 1883` |
| Web dashboard returns 404 | Check proxy settings, verify Node running: `ps aux \| grep node` |
| MQTT broker unhealthy | Check logs: `docker-compose logs mosquitto`, verify volumes |
| High latency on telemetry | Check network bandwidth, may need to increase publish interval |
| ESP32 won't connect to MQTT | Verify WiFi credentials, MQTT ACL rules, firewall rules |

## Support Documentation

- **Architecture Overview**: `documentation/ARCHITECTURE.md`
- **Deployment Guide**: `documentation/DEPLOYMENT.md`
- **MQTT Topics Reference**: `documentation/MQTT_TOPICS.md`
- **Quick Start Guide**: `QUICK_START.md`

## Performance Baseline

Expected metrics after successful deployment:

| Metric | Expected Value |
|--------|----------------|
| MQTT Broker Startup Time | < 5 seconds |
| Web Dashboard Response Time | < 500 ms |
| Telemetry Publish Interval | 2 seconds (simulated) |
| WebSocket Message Latency | < 100 ms |
| Memory Usage (MQTT Broker) | 50-100 MB |
| Memory Usage (Node Backend) | 100-150 MB |

## Rollback Procedure

If deployment has critical issues:

```bash
# Stop MQTT broker
cd /opt/iot-capstone/mqtt-broker
docker-compose down

# Stop web dashboard
pkill -f "npm start"

# Restore from backup (if available)
# cp -r /opt/iot-capstone-backup/* /opt/iot-capstone/

# Restart services
docker-compose up -d
npm start
```

---

**Deployment Completed:** Record the date/time and any custom configurations made.

**Date:** ________________  
**Deployed By:** ________________  
**Configuration Notes:**  
