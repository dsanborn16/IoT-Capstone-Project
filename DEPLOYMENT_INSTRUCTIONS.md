# IoT Capstone Project - Deployment Instructions for 192.168.20.88

## Quick Start (3 Methods)

### Method 1: Automated Deployment via Bash (Recommended for Linux)
```bash
# 1. Log into server
ssh root@192.168.20.88

# 2. Extract project (after transfer)
cd /opt
tar -xzf IoT-Capstone-Deploy.tar.gz -C iot-capstone/

# 3. Run deployment script
cd iot-capstone
bash DEPLOY_TO_SERVER.sh
```

**Expected Duration:** 3-5 minutes
**Result:** MQTT broker and web dashboard running and accessible

---

### Method 2: Manual Deployment (Step-by-Step)
See: `SERVER_DEPLOYMENT_CHECKLIST.md`

**Expected Duration:** 15-20 minutes with verification
**Best For:** Learning deployment process or custom configurations

---

### Method 3: Windows/PowerShell Server Deployment
```powershell
# 1. On Windows server, run PowerShell as Administrator
.\DEPLOY_WINDOWS.ps1 -ProjectPath "C:\IoT-Capstone"

# 2. Access dashboard
# Open browser: http://localhost:3000
```

**Expected Duration:** 3-5 minutes
**Best For:** Windows Server deployments

---

## File Transfer to 192.168.20.88

### Transfer Option A: SCP (Linux/Mac/Windows with OpenSSH)
```bash
scp -r "Senior Project/*" root@192.168.20.88:/opt/iot-capstone/
```

### Transfer Option B: Compressed Archive (Any Platform)
```bash
# Create archive
tar -czf IoT-Capstone-Deploy.tar.gz \
  --exclude=node_modules \
  --exclude=.git \
  ../"Senior Project"/*

# Transfer archive (via USB, network share, or SCP)
scp IoT-Capstone-Deploy.tar.gz root@192.168.20.88:/opt/

# Extract on server
ssh root@192.168.20.88 "cd /opt && tar -xzf IoT-Capstone-Deploy.tar.gz -C iot-capstone/"
```

### Transfer Option C: Git Clone (if Repository Available)
```bash
ssh root@192.168.20.88 "git clone <repo-url> /opt/iot-capstone"
cd /opt/iot-capstone && bash DEPLOY_TO_SERVER.sh
```

---

## Deployment Package Contents

| File/Folder | Purpose | Size |
|-------------|---------|------|
| `mqtt-broker/` | Docker MQTT broker configuration | 2 KB |
| `esp32-firmware/` | ESP32 C++ firmware source (reference) | 15 KB |
| `web-dashboard/` | Node.js backend + frontend | 30 KB |
| `documentation/` | Architecture, deployment, MQTT guides | 25 KB |
| `DEPLOY_TO_SERVER.sh` | Automated Linux deployment script | 3 KB |
| `DEPLOY_WINDOWS.ps1` | Automated Windows deployment script | 4 KB |
| `SERVER_DEPLOYMENT_CHECKLIST.md` | Manual step-by-step guide | 6 KB |
| `DEPLOYMENT_SUMMARY.md` | Executive overview | 8 KB |

**Total Size:** ~90 KB (compressed: ~30 KB)

---

## System Requirements

### Server (192.168.20.88)
- **OS:** Ubuntu 18.04+ / Debian 10+ / Windows Server 2019+
- **RAM:** Minimum 2 GB
- **Disk:** 5 GB free space (1 GB for application, 4 GB for MQTT persistence)
- **Network:** Connected to same network as ESP32 nodes
- **Ports:** 1883, 9001, 3000 available

### Container Runtime (if Docker)
- Docker 20.10+
- Docker Compose 1.29+

### Node.js (Backend)
- Node.js 14+ (LTS recommended)
- npm 6+

---

## Deployment Workflow

```
┌─────────────────────────────────────────────────────────────────┐
│ 1. TRANSFER PROJECT FILES TO 192.168.20.88:/opt/iot-capstone   │
│    └─ Via SCP, Git, USB, or network share                       │
└────────────────────┬────────────────────────────────────────────┘
                     │
┌────────────────────▼────────────────────────────────────────────┐
│ 2. SSH INTO SERVER: ssh root@192.168.20.88                      │
│    └─ Password authentication or key-based SSH                  │
└────────────────────┬────────────────────────────────────────────┘
                     │
         ┌───────────┴───────────┐
         │                       │
    ┌────▼──────┐          ┌────▼──────────┐
    │ AUTOMATED │          │ MANUAL SETUP  │
    │ DEPLOY    │          │ CHECKLIST     │
    │ (3-5 min) │          │ (15-20 min)   │
    └────┬──────┘          └────┬──────────┘
         │                       │
         ├── Run script:         ├── Install Docker
         │   bash               │   Install Node.js
         │   DEPLOY_*.sh        │   Create directories
         │                       │   Start MQTT broker
         └──────┬────────────────┘
                │
┌───────────────▼────────────────────────────────────────────────┐
│ 3. VERIFY DEPLOYMENT                                            │
│    ✓ MQTT Broker running on port 1883                          │
│    ✓ MQTT WebSocket on port 9001                               │
│    ✓ Web Dashboard accessible on port 3000                     │
└───────────────┬────────────────────────────────────────────────┘
                │
┌───────────────▼────────────────────────────────────────────────┐
│ 4. ACCESS DASHBOARD                                             │
│    http://192.168.20.88:3000                                   │
│    (Real-time telemetry and control interface)                 │
└──────────────────────────────────────────────────────────────────┘
```

---

## Post-Deployment Configuration

### Step 1: Firewall Rules (OPNsense or Linux)
```bash
# Allow MQTT broker ports
ufw allow 1883/tcp
ufw allow 9001/tcp
ufw allow 3000/tcp

# Or in OPNsense Web UI:
# Services > Firewall > Rules
# - Allow 192.168.20.88:1883 from IoT VLAN
# - Allow 192.168.20.88:9001 from Management VLAN
# - Allow 192.168.20.88:3000 from Management VLAN
```

### Step 2: VLAN Configuration (Optional but Recommended)
```bash
# Create IoT VLAN (if using OPNsense)
# Interfaces > VLANs > Create
# - Parent Interface: em1 (example)
# - VLAN Tag: 20
# - Description: IoT-Network

# Create Management VLAN
# - Parent Interface: em1
# - VLAN Tag: 10
# - Description: Management-Network

# Assign MQTT Broker to IoT VLAN
# Firewall Rules: Allow inter-VLAN communication for management dashboard
```

### Step 3: Service Monitoring
```bash
# Create systemd service for Node.js backend (optional)
# /etc/systemd/system/iot-dashboard.service

[Unit]
Description=IoT Dashboard
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=/opt/iot-capstone/web-dashboard
ExecStart=/usr/bin/npm start
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target

# Enable and start
systemctl daemon-reload
systemctl enable iot-dashboard
systemctl start iot-dashboard
```

### Step 4: Backup Configuration
```bash
# Backup MQTT messages daily
crontab -e

# Add:
0 2 * * * tar -czf /backup/mqtt_$(date +\%Y\%m\%d).tar.gz /opt/iot-capstone/mqtt-broker/mosquitto_data

# Or use rsync for incremental backups
0 */6 * * * rsync -av /opt/iot-capstone/mqtt-broker/mosquitto_data /backup/
```

---

## Accessing the Deployment

### Web Dashboard
```
URL: http://192.168.20.88:3000
Features:
  • Real-time telemetry from 5 ESP32 nodes
  • Relay/LED control for each node
  • MQTT connection status
  • Message count and timestamp tracking
```

### MQTT Broker
```
Endpoint: mqtt://192.168.20.88:1883
WebSocket: ws://192.168.20.88:9001

Credentials (see mqtt-broker/config/passwd.txt):
  node1-5: Respective node authentication
  dashboard: Web dashboard user
```

### SSH Terminal
```
ssh root@192.168.20.88
cd /opt/iot-capstone
```

---

## Verification Checklist

After deployment, verify all components:

```bash
# 1. Check MQTT Broker
docker-compose -f mqtt-broker/docker-compose.yml ps
mosquitto_sub -h localhost -t '$SYS/broker/version' -C 1

# 2. Check Web Dashboard Backend
ps aux | grep node
curl http://localhost:3000

# 3. Check Port Availability
netstat -tlnp | grep -E '1883|9001|3000'

# 4. Test MQTT Publish/Subscribe
# Terminal 1: Subscribe
mosquitto_sub -h localhost -t 'sensor/node1/telemetry'

# Terminal 2: Publish
mosquitto_pub -h localhost -t 'sensor/node1/telemetry' \
  -m '{"temp":25.5,"voltage":5.0,"led":"on"}'
```

---

## Troubleshooting

### Symptom: "Connection refused" on port 1883
```bash
# Solution 1: Check MQTT container
docker-compose -f mqtt-broker/docker-compose.yml logs

# Solution 2: Restart MQTT broker
docker-compose -f mqtt-broker/docker-compose.yml restart

# Solution 3: Check firewall
sudo ufw status
sudo ufw allow 1883/tcp
```

### Symptom: Web dashboard returns 404
```bash
# Solution 1: Check Node.js process
ps aux | grep node

# Solution 2: Check logs
tail -f web-dashboard/server.log

# Solution 3: Restart backend
pkill -f "npm start"
cd web-dashboard && npm start
```

### Symptom: High latency or connection drops
```bash
# Check network
# 1. Verify server connectivity: ping 192.168.20.88
# 2. Check bandwidth: iftop or nethogs
# 3. Verify firewall rules: ufw show added
# 4. Check for packet loss: mtr 192.168.20.88
```

### Symptom: ESP32 won't connect to MQTT
```bash
# Verify MQTT ACLs
cat mqtt-broker/config/acl.conf

# Check authentication
mosquitto_acl_file test -acc sub 'sensor/node1/telemetry' node1

# Logs
docker-compose -f mqtt-broker/docker-compose.yml logs mosquitto
```

---

## Next Steps

1. **Deploy ESP32 Firmware** (After MQTT broker verification)
   - See: `documentation/DEPLOYMENT.md` section "ESP32 Firmware Deployment"
   - Program 5 boards with node1-node5 variants
   - Configure WiFi SSID/password for your network

2. **Monitor Telemetry**
   - Access http://192.168.20.88:3000
   - Verify telemetry appears for each node (every 2 seconds)
   - Test relay/LED control buttons

3. **Production Setup**
   - Set up monitoring alerts
   - Configure automated backups
   - Document custom configurations
   - Create maintenance runbook

---

## Support Resources

| Document | Purpose |
|----------|---------|
| `QUICK_START.md` | 5-minute quick reference |
| `ARCHITECTURE.md` | System design and data flow |
| `DEPLOYMENT.md` | Detailed deployment procedures |
| `MQTT_TOPICS.md` | MQTT topic structure and examples |
| `FILE_MANIFEST.md` | Complete file inventory |

---

## Success Criteria

Deployment is successful when:

✓ SSH access to 192.168.20.88 confirmed
✓ Project files transferred to /opt/iot-capstone/
✓ MQTT broker container running (docker ps shows mosquitto)
✓ MQTT port 1883 listening (netstat confirms)
✓ MQTT WebSocket port 9001 listening
✓ Node.js backend process running
✓ Web dashboard accessible at http://192.168.20.88:3000
✓ Dashboard displays 5 node status cards (ready for ESP32 data)
✓ MQTT topics correct in configuration

---

**Ready to Deploy!**

Your IoT Capstone Project is fully prepared for deployment. Follow one of the methods above and your system will be online within minutes.

*For questions or issues, refer to the documentation files or review deployment logs.*
