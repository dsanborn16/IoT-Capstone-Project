/*
 * IoT Dashboard - Frontend Client
 * 
 * Purpose: Real-time WebSocket client for telemetry display and control
 * 
 * Architecture:
 * 1. Connect to backend via Socket.io WebSocket
 * 2. Listen for telemetry updates from MQTT broker (via backend)
 * 3. Render 5 node cards with live temperature, voltage, LED state
 * 4. Send control commands (relay toggle) back to backend
 * 
 * Data Update Flow:
 *   Backend emits 'node_data_update' ---> Page receives ---> DOM updates
 */

// ===== SOCKET.IO CONNECTION =====

/**
 * Establish WebSocket connection to backend
 */
const socket = io();

// ===== STATE MANAGEMENT =====

let nodeDataCache = {
  1: { temp: '--', voltage: '--', timestamp: 0, led_state: false },
  2: { temp: '--', voltage: '--', timestamp: 0, led_state: false },
  3: { temp: '--', voltage: '--', timestamp: 0, led_state: false },
  4: { temp: '--', voltage: '--', timestamp: 0, led_state: false },
  5: { temp: '--', voltage: '--', timestamp: 0, led_state: false }
};

let mqttConnected = false;

// ===== DOM INITIALIZATION =====

document.addEventListener('DOMContentLoaded', () => {
  console.log('[App] Initializing dashboard...');
  initializeDashboard();
});

/**
 * initializeDashboard()
 * Creates the node card DOM structure
 */
function initializeDashboard() {
  const container = document.getElementById('nodes-container');
  
  // Create 5 node cards
  for (let i = 1; i <= 5; i++) {
    const card = createNodeCard(i);
    container.appendChild(card);
  }
  
  console.log('[App] Dashboard initialized with 5 node cards');
}

/**
 * createNodeCard(nodeId)
 * Factory function to create a card for a specific node
 * Returns: HTMLElement (Bootstrap card)
 */
function createNodeCard(nodeId) {
  const col = document.createElement('div');
  col.className = 'col-lg-4 col-md-6 col-sm-12';
  col.id = `node-${nodeId}-container`;
  
  const card = document.createElement('div');
  card.className = 'node-card';
  card.innerHTML = `
    <!-- Card Header -->
    <div class="node-card-header">
      <span class="node-id">Node ${nodeId}</span>
      <div class="node-status-indicator" id="node-${nodeId}-indicator"></div>
    </div>
    
    <!-- Card Body -->
    <div class="node-card-body">
      <!-- LED State -->
      <div class="led-state">
        <span>LED Status:</span>
        <div class="led-indicator" id="node-${nodeId}-led"></div>
        <span id="node-${nodeId}-led-text">OFF</span>
      </div>
      
      <!-- Temperature Telemetry -->
      <div class="telemetry-row telemetry-temp">
        <span class="telemetry-label">Temperature</span>
        <span>
          <span class="telemetry-value" id="node-${nodeId}-temp">--</span>
          <span class="telemetry-unit">°C</span>
        </span>
      </div>
      
      <!-- Voltage Telemetry -->
      <div class="telemetry-row telemetry-voltage">
        <span class="telemetry-label">Voltage</span>
        <span>
          <span class="telemetry-value" id="node-${nodeId}-voltage">--</span>
          <span class="telemetry-unit">V</span>
        </span>
      </div>
      
      <!-- Timestamp -->
      <div class="timestamp">
        Last update: <span id="node-${nodeId}-timestamp">Never</span>
      </div>
      
      <!-- Control Button -->
      <button 
        class="control-button"
        onclick="toggleRelay(${nodeId})"
        id="node-${nodeId}-btn">
        Toggle Relay
      </button>
    </div>
  `;
  
  col.appendChild(card);
  return col;
}

// ===== SOCKET.IO EVENT LISTENERS =====

/**
 * Socket Event: connect
 * Triggered when WebSocket connection is established
 */
socket.on('connect', () => {
  console.log('[Socket] Connected to backend, ID:', socket.id);
  showAlert('Connection established', 'success');
});

/**
 * Socket Event: mqtt_status
 * Receives MQTT broker connection status
 * Data: { connected: bool }
 */
socket.on('mqtt_status', (data) => {
  mqttConnected = data.connected;
  updateMqttStatusBadge();
  
  if (data.connected) {
    console.log('[Socket] MQTT broker connected');
  } else {
    console.log('[Socket] MQTT broker disconnected');
    showAlert('MQTT Broker disconnected', 'warning');
  }
});

/**
 * Socket Event: node_data_snapshot
 * Receives initial snapshot of all node data on first connection
 * Data: { 1: {...}, 2: {...}, ..., 5: {...} }
 */
socket.on('node_data_snapshot', (data) => {
  console.log('[Socket] Received node data snapshot');
  nodeDataCache = { ...nodeDataCache, ...data };
  renderAllNodes();
});

/**
 * Socket Event: node_data_update
 * Receives periodic telemetry updates from backend
 * Data: { 1: {...}, 2: {...}, ..., 5: {...} }
 */
socket.on('node_data_update', (data) => {
  // Update cache with new data
  for (const nodeId in data) {
    if (data.hasOwnProperty(nodeId)) {
      nodeDataCache[nodeId] = data[nodeId];
    }
  }
  
  // Update DOM
  renderAllNodes();
});

/**
 * Socket Event: control_ack
 * Receives confirmation that control command was processed
 * Data: { nodeId: int, action: string, success: bool }
 */
socket.on('control_ack', (data) => {
  const { nodeId, action, success } = data;
  
  if (success) {
    console.log(`[Socket] Control command successful: Node ${nodeId} - ${action}`);
    showAlert(`Node ${nodeId} relay ${action}ed`, 'success', 2000);
  } else {
    console.error(`[Socket] Control command failed for Node ${nodeId}`);
    showAlert(`Failed to control Node ${nodeId}`, 'danger', 3000);
  }
});

/**
 * Socket Event: error
 * Receives error messages from backend
 */
socket.on('error', (data) => {
  console.error('[Socket] Error from backend:', data);
  showAlert(`Error: ${data.message}`, 'danger');
});

/**
 * Socket Event: disconnect
 * Triggered when WebSocket connection is lost
 */
socket.on('disconnect', () => {
  console.warn('[Socket] Disconnected from backend');
  showAlert('Connection lost. Reconnecting...', 'warning');
});

// ===== DOM UPDATE FUNCTIONS =====

/**
 * renderAllNodes()
 * Updates all 5 node cards with latest cached data
 */
function renderAllNodes() {
  for (let i = 1; i <= 5; i++) {
    renderNodeCard(i);
  }
}

/**
 * renderNodeCard(nodeId)
 * Updates a single node card with cached data
 */
function renderNodeCard(nodeId) {
  const data = nodeDataCache[nodeId];
  
  if (!data) {
    console.warn(`[Render] No data for node ${nodeId}`);
    return;
  }
  
  // Temperature
  const tempElement = document.getElementById(`node-${nodeId}-temp`);
  if (tempElement) {
    if (typeof data.temp === 'number') {
      tempElement.textContent = data.temp.toFixed(1);
    } else {
      tempElement.textContent = data.temp || '--';
    }
  }
  
  // Voltage
  const voltElement = document.getElementById(`node-${nodeId}-voltage`);
  if (voltElement) {
    if (typeof data.voltage === 'number') {
      voltElement.textContent = data.voltage.toFixed(2);
    } else {
      voltElement.textContent = data.voltage || '--';
    }
  }
  
  // LED State
  updateLedIndicator(nodeId, data.led_state);
  
  // Timestamp
  const tsElement = document.getElementById(`node-${nodeId}-timestamp`);
  if (tsElement && data.timestamp) {
    const lastUpdate = formatTimestamp(data.timestamp);
    tsElement.textContent = lastUpdate;
  }
}

/**
 * updateLedIndicator(nodeId, state)
 * Updates the LED visual indicator
 */
function updateLedIndicator(nodeId, state) {
  const ledIndicator = document.getElementById(`node-${nodeId}-led`);
  const ledText = document.getElementById(`node-${nodeId}-led-text`);
  
  if (ledIndicator) {
    if (state) {
      ledIndicator.classList.remove('off');
      ledIndicator.classList.add('on');
      ledText.textContent = 'ON';
    } else {
      ledIndicator.classList.remove('on');
      ledIndicator.classList.add('off');
      ledText.textContent = 'OFF';
    }
  }
}

/**
 * updateMqttStatusBadge()
 * Updates the MQTT connection status badge in the header
 */
function updateMqttStatusBadge() {
  const badge = document.getElementById('mqtt-status-badge');
  
  if (badge) {
    if (mqttConnected) {
      badge.classList.remove('disconnected');
      badge.classList.add('connected');
      badge.innerHTML = '● MQTT Connected';
    } else {
      badge.classList.remove('connected');
      badge.classList.add('disconnected');
      badge.innerHTML = '● MQTT Disconnected';
    }
  }
}

// ===== CONTROL FUNCTIONS =====

/**
 * toggleRelay(nodeId)
 * Sends a relay toggle command to the backend via WebSocket
 * Called when user clicks "Toggle Relay" button
 */
function toggleRelay(nodeId) {
  console.log(`[Control] User clicked relay button for Node ${nodeId}`);
  
  // Disable button temporarily
  const button = document.getElementById(`node-${nodeId}-btn`);
  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = 'Sending...';
  
  // Send control command to backend
  socket.emit('control_relay', {
    nodeId: nodeId,
    action: 'toggle'
  }, () => {
    // Re-enable button after timeout
    setTimeout(() => {
      button.disabled = false;
      button.textContent = originalText;
    }, 1000);
  });
}

// ===== UTILITY FUNCTIONS =====

/**
 * formatTimestamp(ms)
 * Converts milliseconds to human-readable time format
 */
function formatTimestamp(ms) {
  const now = Date.now();
  const diff = now - ms;
  
  // Less than 1 second
  if (diff < 1000) {
    return 'just now';
  }
  
  // Less than 1 minute
  if (diff < 60000) {
    const seconds = Math.floor(diff / 1000);
    return `${seconds}s ago`;
  }
  
  // Less than 1 hour
  if (diff < 3600000) {
    const minutes = Math.floor(diff / 60000);
    return `${minutes}m ago`;
  }
  
  // Time format
  const date = new Date(ms);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  
  return `${hours}:${minutes}:${seconds}`;
}

/**
 * showAlert(message, type, duration)
 * Displays a dismissible alert at the top of the page
 * type: 'success' | 'warning' | 'danger'
 * duration: auto-dismiss after N ms (null = manual dismiss)
 */
function showAlert(message, type = 'info', duration = null) {
  const container = document.getElementById('alert-container');
  
  const alert = document.createElement('div');
  alert.className = `alert alert-${type} alert-dismissible fade show`;
  alert.role = 'alert';
  alert.innerHTML = `
    ${message}
    <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
  `;
  
  container.appendChild(alert);
  
  // Auto-dismiss if duration specified
  if (duration) {
    setTimeout(() => {
      alert.remove();
    }, duration);
  }
}

// ===== INITIALIZATION ON LOAD =====

console.log('[App] Frontend script loaded. Waiting for WebSocket connection...');
