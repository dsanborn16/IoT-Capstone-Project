# MQTT Topics Reference

Complete guide to all MQTT topics used in the IoT ecosystem.

## Topic Hierarchy

```
esp32/
├── node1/
│   ├── telemetry    (ESP32 → Broker → Backend)
│   └── control      (Backend → Broker → ESP32)
├── node2/
│   ├── telemetry
│   └── control
├── node3/
│   ├── telemetry
│   └── control
├── node4/
│   ├── telemetry
│   └── control
└── node5/
    ├── telemetry
    └── control
```

---

## Topic Details

### Telemetry Topics (ESP32 → Backend)

**Topic Pattern**: `esp32/nodeX/telemetry`  
**Publisher**: ESP32 firmware  
**Subscriber**: Web dashboard backend  
**QoS**: 1 (at least once)  
**Publish Interval**: Every 2 seconds  

**Payload Format** (JSON):
```json
{
  "node_id": 1,
  "temp": 25.3,
  "voltage": 4.8,
  "timestamp": 120000,
  "led_state": false
}
```

**Field Descriptions**:
| Field | Type | Range | Unit | Notes |
|-------|------|-------|------|-------|
| node_id | int | 1-5 | - | Node identifier |
| temp | float | -10 to 60 | °C | Simulated with ±3°C noise |
| voltage | float | 3.0 to 5.5 | V | Simulated with ±0.3V noise |
| timestamp | long | 0+ | ms | Milliseconds since ESP32 boot |
| led_state | bool | true/false | - | Current LED state |

**Size**: ~150-200 bytes per message

**Example (Raw MQTT)**:
```bash
mosquitto_sub -h localhost -u dashboard_client \
  -P iot_password_dashboard -t 'esp32/+/telemetry'

# Output:
# {"node_id":1,"temp":"25.3","voltage":"4.80","timestamp":120000,"led_state":false}
```

---

### Control Topics (Backend → ESP32)

**Topic Pattern**: `esp32/nodeX/control`  
**Publisher**: Web dashboard backend  
**Subscriber**: ESP32 firmware  
**QoS**: 1 (at least once)  

**Payload Format** (JSON):
```json
{
  "action": "toggle"
}
```

**Valid Actions**:
- `"toggle"`: Switch LED to opposite state (ON → OFF or OFF → ON)
- `"on"`: Turn LED ON (GPIO2 → HIGH)
- `"off"`: Turn LED OFF (GPIO2 → LOW)

**Size**: ~25-30 bytes per message

**Example (Sending Control)**:
```bash
mosquitto_pub -h localhost -u dashboard_client \
  -P iot_password_dashboard \
  -t esp32/node1/control \
  -m '{"action":"toggle"}'

# ESP32 receives and toggles LED
# Next telemetry message will reflect new led_state
```

---

## Access Control (ACL Rules)

### ESP32 Node 1 (esp32_node1)

```
user esp32_node1
  topic write esp32/node1/telemetry    # Can publish telemetry
  topic read esp32/node1/control       # Can subscribe to control
```

Can ONLY access:
- ✅ Write to: `esp32/node1/telemetry`
- ✅ Read from: `esp32/node1/control`

Cannot access:
- ❌ Other nodes' topics
- ❌ Read telemetry topics
- ❌ root topics

### Dashboard Client (dashboard_client)

```
user dashboard_client
  topic read esp32/+/telemetry         # Subscribe to all telemetry
  topic write esp32/+/control          # Publish to all control topics
  topic read esp32/+/control           # (for logging / verification)
```

Can:
- ✅ Subscribe to: `esp32/1/telemetry`, `esp32/2/telemetry`, ..., `esp32/5/telemetry`
- ✅ Publish to: `esp32/1/control`, `esp32/2/control`, ..., `esp32/5/control`
- ✅ Subscribe to: Any `/control` topic for monitoring

Cannot:
- ❌ Receive published telemetry from other users
- ❌ Publish to telemetry topics

---

## Message Flow Timeline

### Telemetry Publishing (Full Cycle)

```
Time T=0s
  ESP32 #1 publishes to esp32/node1/telemetry
    └─ Payload: {"node_id":1,"temp":25.3,"voltage":4.8,...}

Time T=1-100ms
  Mosquitto broker receives message
    └─ Checks ACL: esp32_node1 can write to esp32/node1/telemetry ✓
    └─ Routes to all subscribers of esp32/1/telemetry

Time T=100-200ms
  Node.js backend receives (subscribed to esp32/+/telemetry)
    └─ Parses JSON
    └─ Updates cache: nodeData[1] = {...}
    └─ Logs: "[MQTT] Node 1 telemetry received"

Time T=200-500ms
  Node.js emits to WebSocket clients (every 500ms batch)
    └─ Event: 'node_data_update'
    └─ Payload: { 1: {...}, 2: {...}, ..., 5: {...} }

Time T=500-600ms
  Browser receives WebSocket update
    └─ JavaScript updates cache
    └─ Renders DOM: updates temperature display
    └─ User sees new value

Total Latency: ~500-700ms from ESP32 publish to browser display
```

### Control Command Flow

```
Time T=0s
  User clicks "Toggle Relay" button on Node 1 card

Time T=50-100ms
  Browser emits: 'control_relay'
    └─ event.data = { nodeId: 1, action: "toggle" }

Time T=100-150ms
  Node.js backend receives event
    └─ Validates: nodeId=1 (ok), action=toggle (ok)
    └─ Builds MQTT message: { action: "toggle" }
    └─ Publishes to esp32/node1/control

Time T=150-250ms
  Mosquitto broker receives, checks ACL
    └─ ACL: dashboard_client can write to esp32/node1/control ✓
    └─ Routes to all subscribers (ESP32 #1)

Time T=250-350ms
  ESP32 #1 receives via MQTT callback
    └─ mqtt_callback(topic, payload) triggered
    └─ Parses JSON: action="toggle"
    └─ Sets led_state = !led_state
    └─ digitalWrite(2, led_state ? HIGH : LOW)
    └─ Logs: "LED toggled to: ON"

Time T=2s
  ESP32 #1 next telemetry publish
    └─ New payload includes led_state=true

Time T=2.5s
  Browser receives updated telemetry via WebSocket
    └─ Updates LED indicator to yellow (ON state)

Total Round-Trip Latency: ~2.5 seconds (controlled by telemetry interval)
```

---

## Debugging with MQTT CLI

### Subscribe to All Telemetry

```bash
mosquitto_sub -h 192.168.100.10 -u dashboard_client \
  -P iot_password_dashboard -t 'esp32/+/telemetry' -v

# Output (verbose shows topic):
# esp32/node1/telemetry {"node_id":1,"temp":"25.3",...}
# esp32/node2/telemetry {"node_id":2,"temp":"24.8",...}
```

### Monitor Specific Node

```bash
mosquitto_sub -h localhost -u esp32_node1 \
  -P iot_password -t 'esp32/node1/#' -v

# Output shows both telemetry (published by node1)
# and control messages (received by node1)
```

### Publish Test Telemetry

```bash
mosquitto_pub -h localhost -u dashboard_client \
  -P iot_password_dashboard \
  -t esp32/node1/telemetry \
  -m '{"node_id":1,"temp":99.9,"voltage":5.5,"timestamp":999,"led_state":true}'

# Dashboard should show: Temp=99.9°C, Voltage=5.5V, LED=ON
```

### Send Control Command

```bash
mosquitto_pub -h localhost -u dashboard_client \
  -P iot_password_dashboard \
  -t esp32/node1/control \
  -m '{"action":"on"}'

# ESP32 serial monitor should show: "LED turned ON"
```

---

## Common Issues & Topic Debugging

### Issue: Dashboard shows "--" for temperature

**Possible causes**:
1. ESP32 not publishing → Check subscriber list
2. Backend not receiving → Check MQTT connection
3. Telemetry topic has typo → Check topic name in firmware

**Debug**:
```bash
# Check if telemetry is being published
mosquitto_sub -h localhost -u dashboard_client \
  -P iot_password_dashboard -t 'esp32/+/telemetry'

# If no output: ESP32 not connected
# If output: Backend receiving but not rendering (check browser console)
```

### Issue: Relay button doesn't toggle LED

**Possible causes**:
1. Can't publish to control topic (ACL denial)
2. ESP32 not subscribed to control topic
3. Control payload malformed

**Debug**:
```bash
# Check backend can publish
mosquitto_pub -h localhost -u dashboard_client \
  -P iot_password_dashboard \
  -t esp32/node1/control \
  -m '{"action":"toggle"}'

# Check ESP32 serial monitor:
# Should show "MQTT message received on topic: esp32/node1/control"
# If not: Check ACL rules in mosquitto/config/acl.conf
```

### Issue: "Connection denied" error

**Cause**: Wrong username or password

**Check**:
```bash
# Broker credentials (from passwd.txt):
# esp32_node1 → password: iot_password
# dashboard_client → password: iot_password_dashboard

# If wrong: Regenerate with:
mosquitto_passwd -b passwd.txt username newpassword
```

---

## Performance Monitoring

### Monitor Message Rate

```bash
# Count messages per second on telemetry topic
mosquitto_sub -h localhost -u dashboard_client \
  -P iot_password_dashboard -t 'esp32/+/telemetry' | wc -l

# Expected: ~2.5 messages/sec (5 nodes × 1 msg per 2 sec)
```

### Check Broker Load

```bash
# View broker memory and connections
docker stats iot-mqtt-broker

# Expected:
# MEM USAGE: 10-20 MB
# CPU: < 1%
```

### Measure Latency

```bash
# Publish timestamp and measure round-trip
echo $(date +%s%N) | mosquitto_pub -h localhost \
  -u dashboard_client -P iot_password_dashboard \
  -t test/latency -i -

# Subscribe and check arrival time
mosquitto_sub -h localhost -u dashboard_client \
  -P iot_password_dashboard -t test/latency
```

---

## Best Practices

1. **Always use QoS 1** for telemetry and control
2. **Validate JSON** before publishing (prevents parsing errors)
3. **Use node_id** in telemetry payload for verification
4. **Monitor ACL denials** in broker logs for permission issues
5. **Keep payloads small** (< 500 bytes per message)
6. **Use meaningful topic names** for debugging
7. **Include timestamps** in payload for latency analysis
