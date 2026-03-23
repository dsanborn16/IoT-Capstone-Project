/*
 * IoT Web Dashboard - Express Server & MQTT Bridge
 * 
 * Purpose: Node.js/Express backend that bridges MQTT broker and WebSocket frontend
 * 
 * Architecture:
 * 1. Express serves static files (HTML/CSS/JS) from /public
 * 2. Socket.io establishes WebSocket connection with clients
 * 3. MQTT client subscribes to all telemetry topics (esp32/+/telemetry)
 * 4. Incoming telemetry is cached and emitted to frontend via WebSocket
 * 5. Control commands from frontend arrive via Socket.io, forwarded to MQTT
 * 
 * Data Flow:
 *   ESP32 --MQTT--> Mosquitto <--MQTT-- Node.js <--WebSocket--> Dashboard Client
 *   Dashboard Client --WebSocket--> Node.js --MQTT--> Mosquitto --MQTT--> ESP32
 */

const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const mqtt = require('mqtt');
const path = require('path');
require('dotenv').config();

// ===== CONFIGURATION =====

const PORT = process.env.PORT || 3000;
const MQTT_BROKER_URL = process.env.MQTT_BROKER_URL || 'mqtt://192.168.100.10:1883';
const MQTT_USERNAME = process.env.MQTT_USERNAME || 'dashboard_client';
const MQTT_PASSWORD = process.env.MQTT_PASSWORD || 'iot_password_dashboard';

const TELEMETRY_TOPIC = 'esp32/+/telemetry';
const CONTROL_TOPIC_PATTERN = 'esp32/';

// Data update interval (ms) - emit to frontend even if no changes
const EMIT_INTERVAL = 500;

// ===== INITIALIZATION =====

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Serve static files from /public directory
app.use(express.static(path.join(__dirname, 'public')));

// Parse JSON bodies
app.use(express.json());

// ===== GLOBAL STATE =====

// Cache of latest telemetry from each node
const nodeData = {
  1: { temp: null, voltage: null, timestamp: null, led_state: false },
  2: { temp: null, voltage: null, timestamp: null, led_state: false },
  3: { temp: null, voltage: null, timestamp: null, led_state: false },
  4: { temp: null, voltage: null, timestamp: null, led_state: false },
  5: { temp: null, voltage: null, timestamp: null, led_state: false }
};

let mqttConnected = false;
let socketConnected = false;

// ===== MQTT CLIENT SETUP =====

const mqttOptions = {
  clientId: 'dashboard_' + Math.random().toString(16).substr(2, 8),
  username: MQTT_USERNAME,
  password: MQTT_PASSWORD,
  reconnectPeriod: 1000,
  connectTimeout: 10000,
  keepalive: 60
};

const mqttClient = mqtt.connect(MQTT_BROKER_URL, mqttOptions);

/**
 * MQTT Connection Handler
 * Triggered when successfully connected to Mosquitto broker
 */
mqttClient.on('connect', () => {
  console.log('[MQTT] Connected to broker');
  mqttConnected = true;
  
  // Subscribe to all ESP32 telemetry topics
  mqttClient.subscribe(TELEMETRY_TOPIC, (err) => {
    if (err) {
      console.error('[MQTT] Subscription error:', err);
    } else {
      console.log(`[MQTT] Subscribed to: ${TELEMETRY_TOPIC}`);
    }
  });
  
  // Notify connected clients that broker is online
  io.emit('mqtt_status', { connected: true });
});

/**
 * MQTT Message Received Handler
 * Triggered when telemetry arrives on subscribed topics
 * Expected payload: {"temp": 25.3, "voltage": 4.8, "timestamp": 1234567890, "led_state": false, "node_id": 1}
 */
mqttClient.on('message', (topic, message) => {
  try {
    // Parse incoming JSON telemetry
    const data = JSON.parse(message.toString());
    const nodeId = data.node_id;
    
    // Validate node ID
    if (nodeId < 1 || nodeId > 5) {
      console.warn('[MQTT] Invalid node ID:', nodeId);
      return;
    }
    
    // Update cache
    nodeData[nodeId] = {
      temp: data.temp,
      voltage: data.voltage,
      timestamp: data.timestamp,
      led_state: data.led_state
    };
    
    console.log(`[MQTT] Node ${nodeId} telemetry received:`, data);
    
  } catch (error) {
    console.error('[MQTT] Error parsing message:', error);
  }
});

/**
 * MQTT Error Handler
 */
mqttClient.on('error', (err) => {
  console.error('[MQTT] Connection error:', err);
  mqttConnected = false;
  io.emit('mqtt_status', { connected: false });
});

/**
 * MQTT Disconnect Handler
 */
mqttClient.on('disconnect', () => {
  console.log('[MQTT] Disconnected from broker');
  mqttConnected = false;
  io.emit('mqtt_status', { connected: false });
});

// ===== WEBSOCKET (SOCKET.IO) SETUP =====

/**
 * Socket.io Connection Handler
 * Triggered when a web client connects via WebSocket
 */
io.on('connection', (socket) => {
  console.log(`[WebSocket] Client connected: ${socket.id}`);
  socketConnected = true;
  
  // Send current MQTT connection status to new client
  socket.emit('mqtt_status', { connected: mqttConnected });
  
  // Send all cached node data to new client
  socket.emit('node_data_snapshot', nodeData);
  
  /**
   * Socket Event: control_relay
   * Received when frontend sends control command (e.g., relay toggle)
   * Expected data: { nodeId: 1, action: "toggle" | "on" | "off" }
   */
  socket.on('control_relay', (data) => {
    console.log(`[WebSocket] Control command received:`, data);
    
    const { nodeId, action } = data;
    
    // Validate node ID and action
    if (!nodeId || nodeId < 1 || nodeId > 5) {
      console.error('[WebSocket] Invalid node ID:', nodeId);
      socket.emit('error', { message: 'Invalid node ID' });
      return;
    }
    
    if (!['toggle', 'on', 'off'].includes(action)) {
      console.error('[WebSocket] Invalid action:', action);
      socket.emit('error', { message: 'Invalid action' });
      return;
    }
    
    // Build MQTT control topic and payload
    const controlTopic = `esp32/node${nodeId}/control`;
    const payload = JSON.stringify({ action });
    
    // Publish to MQTT broker
    mqttClient.publish(controlTopic, payload, { qos: 1 }, (err) => {
      if (err) {
        console.error('[MQTT] Publish error:', err);
        socket.emit('error', { message: 'Failed to send control command' });
      } else {
        console.log(`[MQTT] Published to ${controlTopic}:`, payload);
        // Optionally echo back to confirm
        socket.emit('control_ack', { nodeId, action, success: true });
      }
    });
  });
  
  /**
   * Socket Event: disconnect
   * Triggered when a web client disconnects
   */
  socket.on('disconnect', () => {
    console.log(`[WebSocket] Client disconnected: ${socket.id}`);
  });
});

// ===== PERIODIC EMISSION OF NODE DATA =====

/**
 * Every 500ms, emit latest node data to all connected clients
 * This ensures frontend stays up-to-date with telemetry from MQTT broker
 */
setInterval(() => {
  if (io.engine.clientsCount > 0) {
    io.emit('node_data_update', nodeData);
  }
}, EMIT_INTERVAL);

// ===== EXPRESS ROUTES =====

/**
 * GET /api/status
 * Returns current system status (MQTT connection, active clients, etc.)
 */
app.get('/api/status', (req, res) => {
  res.json({
    mqtt_connected: mqttConnected,
    websocket_clients: io.engine.clientsCount,
    timestamp: Date.now()
  });
});

/**
 * GET /api/nodes
 * Returns cached telemetry from all nodes
 */
app.get('/api/nodes', (req, res) => {
  res.json(nodeData);
});

/**
 * GET /api/nodes/:id
 * Returns telemetry from a specific node
 */
app.get('/api/nodes/:id', (req, res) => {
  const nodeId = parseInt(req.params.id);
  
  if (nodeId < 1 || nodeId > 5) {
    return res.status(400).json({ error: 'Invalid node ID' });
  }
  
  res.json(nodeData[nodeId]);
});

// ===== SERVER START =====

server.listen(PORT, () => {
  console.log(`========================================`);
  console.log(`IoT Web Dashboard Server Running`);
  console.log(`========================================`);
  console.log(`HTTP Server: http://localhost:${PORT}`);
  console.log(`MQTT Broker: ${MQTT_BROKER_URL}`);
  console.log(`MQTT User: ${MQTT_USERNAME}`);
  console.log(`========================================\n`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down gracefully...');
  mqttClient.end();
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});
