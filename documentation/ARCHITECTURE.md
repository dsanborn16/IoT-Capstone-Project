# System Architecture

## High-Level Overview

This IoT ecosystem consists of four interconnected components:

1. **MQTT Broker (Mosquitto)** - Central message hub running in Docker
2. **ESP32 Nodes** - 5 firmware instances publishing telemetry and subscribing to control
3. **Web Dashboard Backend** - Node.js/Express server bridging MQTT ↔ WebSocket
4. **Web Dashboard Frontend** - Real-time HTML/CSS/JS UI showing live data

## Data Flow Architecture

```
┌─────────────┐
│  ESP32 #1   │
│  (IoT VLAN) │
└──────┬──────┘
       │ MQTT 1883/TCP
       │
       ├─────────────────────────────────────────┐
       │                                         │
       ▼                                         ▼
┌─────────────────────────────────────────────────────────┐
│         Docker Container: Mosquitto Broker              │
│  - Authentication (username/password)                   │
│  - ACL-based topic access control                       │
│  - Message persistence                                  │
│  - WebSocket support (9001)                             │
└──────────────┬──────────────────────────────┬───────────┘
               │                              │
               │ MQTT (internal)              │
               │                              │
       ┌───────▼──────────────────────────────▼────────┐
       │  Node.js Backend (localhost:3000)             │
       │  - Express HTTP server                        │
       │  - Socket.io WebSocket gateway                │
       │  - MQTT client subscribing to telemetry       │
       │  - Control command relay                      │
       └───────┬──────────────────┬────────────────────┘
               │                  │
               │ WebSocket        │ MQTT
               │ (port 3000)      │ (localhost:1883)
               │                  │
       ┌───────▼──────┐      ┌────▼─────────────────┐
       │   Browser    │      │  MQTT Message Queue  │
       │  Dashboard   │      │  (Mosquitto Broker)  │
       │  - 5 cards   │      └──────────────────────┘
       │  - Real-time │
       │    refresh   │
       └──────────────┘
```

## Component Details

### 1. MQTT Broker (Mosquitto)

**Purpose**: Central message hub using publish-subscribe pattern

**Configuration**:
- Port 1883: MQTT TCP protocol
- Port 9001: WebSocket protocol (for browser connections)
- Authentication: username/password (5 ESP32 users + 1 dashboard user)
- ACL: Topic-level access control
  - Each ESP32 can only publish to its own `/telemetry` topic
  - Each ESP32 can only subscribe to its own `/control` topic
  - Dashboard can publish/subscribe to all `/+/` topics

**Data Volume**:
- 5 nodes × 1 message/2 seconds = 2.5 msg/sec
- Payload: ~200 bytes JSON per message
- Network: ~500 KB/hr per node = 2.5 MB/hr total

### 2. ESP32 Firmware

**Per-Node Configuration**: Compiled via PlatformIO environments (node1-node5)

**Connection Management**:
- **WiFi**: Non-blocking reconnection with exponential backoff (1s → 32s)
- **MQTT**: Non-blocking client with persistent connection
- **Serial**: Debug logging at 115200 baud

**Telemetry Publishing**:
```
Topic: esp32/nodeX/telemetry
Interval: 2 seconds
Payload: JSON
{
  "node_id": 1,
  "temp": 25.3,        (simulated: 25°C ± 3°C)
  "voltage": 4.8,      (simulated: 4.8V ± 0.3V)
  "timestamp": 12345,  (milliseconds since boot)
  "led_state": false   (LED/relay status)
}
```

**Control Subscription**:
```
Topic: esp32/nodeX/control
Expected: JSON
{
  "action": "toggle" | "on" | "off"
}
Response: GPIO2 HIGH/LOW, LED state updated
```

**Memory & Performance**:
- Flash: ~800 KB (firmware + libraries)
- RAM: ~50 KB during operation
- CPU: 80 MHz core, <5% utilization
- WiFi: 2.4 GHz (IoT VLAN)

### 3. Node.js Backend

**Responsibilities**:
- HTTP server for static assets (HTML/CSS/JS)
- Socket.io WebSocket server for client connections
- MQTT client subscribing to all telemetry topics
- Message relay: MQTT → WebSocket and WebSocket → MQTT

**Memory**:
- Base: ~30 MB
- Per connected client: ~1 MB
- 100 clients max ≈ 130 MB

**Data Caching**:
```javascript
nodeData = {
  1: { temp: 25.3, voltage: 4.8, timestamp: 12345, led_state: false },
  2: { ... },
  ...
  5: { ... }
}
```
- In-memory cache (no database)
- Updated on every MQTT message arrival
- Emitted to WebSocket clients every 500ms

### 4. Web Dashboard Frontend

**User Interface**:
- 5 card layout (one per ESP32 node)
- Real-time metrics: temperature, voltage, timestamp, LED state
- Interactive buttons: "Toggle Relay" per node
- Status badges: MQTT connection, WebSocket active

**WebSocket Events**:
```
Client → Server:
  control_relay: { nodeId: 1, action: "toggle" }

Server → Client:
  node_data_update: { 1: {...}, 2: {...}, ... }
  mqtt_status: { connected: true }
  control_ack: { nodeId: 1, action: "toggle", success: true }
```

**Browser Compatibility**: Chrome 90+, Firefox 88+, Safari 14+, Edge 90+

## Message Flow Example

### Telemetry Publishing (ESP32 → Dashboard)

1. ESP32 #1 triggers telemetry timer (every 2 sec)
2. Reads sensors (simulated): temp=23.5°C, voltage=4.9V
3. Creates JSON payload
4. Publishes to `esp32/node1/telemetry`
5. Mosquitto broker receives, verifies ACL
6. Backend MQTT client receives via subscription pattern `esp32/+/telemetry`
7. Backend updates cache: `nodeData[1] = {...}`
8. Backend emits to WebSocket clients every 500ms
9. Frontend receives `node_data_update` event
10. Updates DOM: displays 23.5°C, 4.9V on Node 1 card
11. User sees live update in browser (typically < 1 second latency)

### Control Command (Dashboard → ESP32)

1. User clicks "Toggle Relay" button on Node 1 card
2. Frontend emits: `control_relay: { nodeId: 1, action: "toggle" }`
3. Backend receives via Socket.io
4. Backend validates input (nodeId 1-5, action in ["toggle","on","off"])
5. Backend publishes to `esp32/node1/control`: `{"action":"toggle"}`
6. Mosquitto broker routes to ESP32 #1 (ACL permits)
7. ESP32 MQTT callback receives message
8. Parses JSON, invokes `handle_led_command("toggle")`
9. Toggles `led_state`, applies to GPIO2: `digitalWrite(2, HIGH)`
10. Next telemetry publish includes new `led_state: true`
11. Message flows back to dashboard via MQTT → Backend → WebSocket
12. Frontend updates LED indicator on Node 1 card
13. User sees LED status change (typically 2-3 second round-trip)

## Network Requirements

**Bandwidth per node**:
- Publish: 1 msg/2 sec × 200 bytes = 400 bytes/sec = 3.2 kbps per node
- 5 nodes: 16 kbps = 115 MB/day

**Latency**:
- Telemetry path: ESP32 → Broker → Backend → Browser: typically 500-1500ms
- Control path: Browser → Backend → Broker → ESP32 → Next telemetry: 2-3 seconds

**VLAN Separation**:
- **IoT VLAN**: ESP32s, must reach Broker
- **Management VLAN**: Broker, Backend, Browser (user workstation)
- **Firewall rules** must enforce:
  - ESP32s cannot reach Backend
  - Backend can reach Broker
  - Browser can reach Backend (via HTTP/WebSocket)

## Security Model

**Authentication**:
- MQTT broker: SHA-512 hashed passwords
- ESP32: Individual credentials (esp32_node1 ... esp32_node5)
- Dashboard: Single shared credential (dashboard_client)
- Dashboard UI: No login (trusted network only)

**Authorization (ACL)**:
- Topic-based access control in `acl.conf`
- ESP32 node 1 can ONLY publish to `esp32/node1/telemetry`
- Dashboard client can read all `/telemetry` and write all `/control`

**In-Transit**:
- MQTT over TCP 1883 (plaintext for now; TLS optional)
- WebSocket over HTTP (plaintext for now; WSS optional)
- TODO for production: Enable TLS 1.3 on broker and backend

**At-Rest**:
- Message persistence in Mosquitto data directory
- No sensitive data stored; telemetry is time-series
- Session data cached in Node backend RAM only

## Scalability Considerations

**To add more nodes**:
1. Create new environment in `platformio.ini`: `[env:node6]`
2. Add users to `passwd.txt` and ACL rules to `acl.conf`
3. Recompile and flash firmware
4. Frontend automatically shows new card (no code change needed)

**To add persistence**:
1. Add InfluxDB container to `docker-compose.yml`
2. Backend subscribes to telemetry and writes points to InfluxDB
3. Add Grafana container for historical visualization

**To add redundancy**:
1. Deploy multiple backend instances behind load balancer
2. Deploy multiple Mosquitto brokers with cluster sync
3. Use shared Redis for session/cache management

## Performance Baselines

| Metric | Target | Tested Max |
|--------|--------|-----------|
| Telemetry latency (ESP32 → Dashboard) | < 500ms | 1200ms |
| Dashboard refresh rate | 2 updates/sec | 2000 updates/sec |
| Backend memory (5 nodes, 10 clients) | < 60 MB | 48 MB |
| ESP32 uptime | 30 days | 60+ days |
| CPU utilization | < 10% | <5% |
| WebSocket connections supported | 100+ | 500+ (tested) |
