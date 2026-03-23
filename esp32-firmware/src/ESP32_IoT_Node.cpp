/*
 * ESP32 IoT Node Firmware
 * 
 * Purpose: Secure, scalable firmware for 5 ESP32 nodes publishing telemetry
 *          and subscribing to control topics via MQTT
 * 
 * Features:
 * - Non-blocking WiFi reconnection with exponential backoff
 * - Non-blocking MQTT client with automatic reconnect
 * - Temperature & voltage telemetry (simulated) every 2 seconds
 * - LED/relay control via MQTT callbacks
 * - JSON-formatted telemetry messages
 * 
 * Compiled with PlatformIO multi-environment support (node1-node5)
 */

#include <Arduino.h>
#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include "config.h"

// ===== GLOBAL VARIABLES =====

// WiFi and network
WiFiClient espClient;
PubSubClient mqttClient(espClient);

// Node identification (set by platformio.ini build flags)
const int NODE_ID = NODE_ID_DEFAULT;
const char* NODE_NAME = NODE_NAME_DEFAULT;
const char* MQTT_USER = MQTT_USER_DEFAULT;

// Topic names (dynamically built for this node)
char telemetry_topic[64];
char control_topic[64];

// Connection state tracking
unsigned long last_wifi_reconnect_attempt = 0;
unsigned long last_mqtt_reconnect_attempt = 0;
unsigned long wifi_reconnect_backoff = WIFI_RECONNECT_MIN_INTERVAL;
unsigned long mqtt_reconnect_backoff = MQTT_RECONNECT_MIN_INTERVAL;

// Telemetry timing
unsigned long last_telemetry_publish = 0;

// LED state tracking
bool led_state = false;

// ===== FUNCTION PROTOTYPES =====
void setup_wifi();
void wifi_reconnect_non_blocking();
void mqtt_reconnect_non_blocking();
void mqtt_callback(char* topic, byte* payload, unsigned int length);
void publish_telemetry();
JsonDocument create_telemetry_json();
void handle_led_command(const char* payload, unsigned int length);
float simulate_temperature();
float simulate_voltage();

// ===== SETUP AND LOOP =====

void setup() {
  // Initialize serial for debugging
  Serial.begin(115200);
  delay(100);
  
  DEBUG_PRINTLN("\n\n");
  DEBUG_PRINTLN("========================================");
  DEBUG_PRINTLN("ESP32 IoT Node Starting Up");
  DEBUG_PRINTLN("========================================");
  
  // Initialize GPIO for LED
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);
  led_state = false;
  
  // Build topic names for this node
  snprintf(telemetry_topic, sizeof(telemetry_topic), "esp32/node%d/telemetry", NODE_ID);
  snprintf(control_topic, sizeof(control_topic), "esp32/node%d/control", NODE_ID);
  
  DEBUG_PRINT("Node ID: ");
  DEBUG_PRINTLN(NODE_ID);
  DEBUG_PRINT("Telemetry topic: ");
  DEBUG_PRINTLN(telemetry_topic);
  DEBUG_PRINT("Control topic: ");
  DEBUG_PRINTLN(control_topic);
  
  // Configure MQTT client
  mqttClient.setServer(MQTT_BROKER_IP, MQTT_BROKER_PORT);
  mqttClient.setCallback(mqtt_callback);
  mqttClient.setBufferSize(512);  // For larger JSON messages
  
  // Initial WiFi connection
  setup_wifi();
  
  DEBUG_PRINTLN("Setup complete. Entering main loop.");
}

void loop() {
  // Non-blocking WiFi connection management
  wifi_reconnect_non_blocking();
  
  // If WiFi is connected, manage MQTT connection
  if (WiFi.status() == WL_CONNECTED) {
    // Non-blocking MQTT connection management
    mqtt_reconnect_non_blocking();
    
    // Process MQTT messages (callbacks)
    if (mqttClient.connected()) {
      mqttClient.loop();
    }
    
    // Publish telemetry at regular interval
    unsigned long now = millis();
    if (now - last_telemetry_publish >= TELEMETRY_INTERVAL) {
      last_telemetry_publish = now;
      publish_telemetry();
    }
  }
  
  // Short delay to prevent watchdog timeout
  delay(10);
}

// ===== WIFI FUNCTIONS =====

/**
 * setup_wifi()
 * Initial WiFi connection attempt (blocking, called once in setup)
 */
void setup_wifi() {
  DEBUG_PRINTLN("\nConnecting to WiFi...");
  DEBUG_PRINT("SSID: ");
  DEBUG_PRINTLN(WIFI_SSID);
  
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  
  // Block for up to 20 seconds waiting for connection
  int max_attempts = 40;
  int attempts = 0;
  
  while (WiFi.status() != WL_CONNECTED && attempts < max_attempts) {
    delay(500);
    DEBUG_PRINT(".");
    attempts++;
  }
  
  DEBUG_PRINTLN();
  
  if (WiFi.status() == WL_CONNECTED) {
    DEBUG_PRINT("WiFi connected! IP: ");
    DEBUG_PRINTLN(WiFi.localIP());
  } else {
    DEBUG_PRINTLN("WiFi connection failed. Will retry in main loop.");
  }
}

/**
 * wifi_reconnect_non_blocking()
 * Non-blocking WiFi reconnection with exponential backoff
 * Called repeatedly in main loop to attempt reconnection without blocking
 */
void wifi_reconnect_non_blocking() {
  // If WiFi is already connected, reset backoff and return
  if (WiFi.status() == WL_CONNECTED) {
    if (wifi_reconnect_backoff != WIFI_RECONNECT_MIN_INTERVAL) {
      DEBUG_PRINTLN("WiFi reconnected. Resetting backoff.");
      wifi_reconnect_backoff = WIFI_RECONNECT_MIN_INTERVAL;
    }
    return;
  }
  
  // If not yet time to retry, return
  unsigned long now = millis();
  if (now - last_wifi_reconnect_attempt < wifi_reconnect_backoff) {
    return;
  }
  
  // Attempt reconnection
  last_wifi_reconnect_attempt = now;
  
  DEBUG_PRINT("Attempting WiFi reconnection (backoff: ");
  DEBUG_PRINT(wifi_reconnect_backoff);
  DEBUG_PRINTLN("ms)");
  
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  
  // Exponential backoff: double the backoff time (up to max)
  wifi_reconnect_backoff = min(wifi_reconnect_backoff * 2, (unsigned long)WIFI_RECONNECT_MAX_INTERVAL);
}

// ===== MQTT FUNCTIONS =====

/**
 * mqtt_reconnect_non_blocking()
 * Non-blocking MQTT reconnection with exponential backoff
 * Maintains persistent MQTT connection after WiFi is established
 */
void mqtt_reconnect_non_blocking() {
  // If MQTT is already connected, reset backoff and return
  if (mqttClient.connected()) {
    if (mqtt_reconnect_backoff != MQTT_RECONNECT_MIN_INTERVAL) {
      DEBUG_PRINTLN("MQTT reconnected. Resetting backoff.");
      mqtt_reconnect_backoff = MQTT_RECONNECT_MIN_INTERVAL;
    }
    return;
  }
  
  // If not yet time to retry, return
  unsigned long now = millis();
  if (now - last_mqtt_reconnect_attempt < mqtt_reconnect_backoff) {
    return;
  }
  
  // Attempt reconnection
  last_mqtt_reconnect_attempt = now;
  
  DEBUG_PRINT("Attempting MQTT reconnection (backoff: ");
  DEBUG_PRINT(mqtt_reconnect_backoff);
  DEBUG_PRINTLN("ms)");
  
  // Build unique client ID (prevents duplicate connections)
  char client_id[32];
  snprintf(client_id, sizeof(client_id), "esp32_node_%d", NODE_ID);
  
  // Attempt to connect with username and password
  if (mqttClient.connect(client_id, MQTT_USER, MQTT_PASSWORD)) {
    DEBUG_PRINTLN("Connected to MQTT broker!");
    
    // Subscribe to control topic
    if (mqttClient.subscribe(control_topic)) {
      DEBUG_PRINT("Subscribed to: ");
      DEBUG_PRINTLN(control_topic);
    } else {
      DEBUG_PRINTLN("Failed to subscribe to control topic");
    }
    
    // Reset backoff on successful connection
    mqtt_reconnect_backoff = MQTT_RECONNECT_MIN_INTERVAL;
  } else {
    DEBUG_PRINT("MQTT connection failed (code: ");
    DEBUG_PRINT(mqttClient.state());
    DEBUG_PRINTLN(")");
    
    // Exponential backoff: double the backoff time (up to max)
    mqtt_reconnect_backoff = min(mqtt_reconnect_backoff * 2, (unsigned long)MQTT_RECONNECT_MAX_INTERVAL);
  }
}

/**
 * mqtt_callback(char* topic, byte* payload, unsigned int length)
 * Callback function triggered when MQTT message is received
 * Dispatches to appropriate handler based on topic
 */
void mqtt_callback(char* topic, byte* payload, unsigned int length) {
  DEBUG_PRINT("MQTT message received on topic: ");
  DEBUG_PRINTLN(topic);
  
  // Check if this is a control message for this node
  if (strcmp(topic, control_topic) == 0) {
    handle_led_command((const char*)payload, length);
  } else {
    DEBUG_PRINTLN("Topic not recognized");
  }
}

/**
 * handle_led_command(const char* payload, unsigned int length)
 * Parses control payload and toggles LED/relay
 * Expected payload: {"action": "toggle"} or {"action": "on"} or {"action": "off"}
 */
void handle_led_command(const char* payload, unsigned int length) {
  DEBUG_PRINT("Control payload (");
  DEBUG_PRINT(length);
  DEBUG_PRINTLN(" bytes):");
  DEBUG_PRINTLN(String((char*)payload).substring(0, length));
  
  // Parse JSON
  StaticJsonDocument<256> doc;
  DeserializationError error = deserializeJson(doc, payload, length);
  
  if (error) {
    DEBUG_PRINT("JSON parse error: ");
    DEBUG_PRINTLN(error.c_str());
    return;
  }
  
  // Extract action
  const char* action = doc["action"];
  
  if (action == nullptr) {
    DEBUG_PRINTLN("No action in payload");
    return;
  }
  
  // Execute action
  if (strcmp(action, "toggle") == 0) {
    led_state = !led_state;
    DEBUG_PRINT("LED toggled to: ");
    DEBUG_PRINTLN(led_state ? "ON" : "OFF");
  } else if (strcmp(action, "on") == 0) {
    led_state = true;
    DEBUG_PRINTLN("LED turned ON");
  } else if (strcmp(action, "off") == 0) {
    led_state = false;
    DEBUG_PRINTLN("LED turned OFF");
  } else {
    DEBUG_PRINT("Unknown action: ");
    DEBUG_PRINTLN(action);
    return;
  }
  
  // Apply to GPIO
  digitalWrite(LED_PIN, led_state ? HIGH : LOW);
}

// ===== TELEMETRY FUNCTIONS =====

/**
 * publish_telemetry()
 * Publishes current sensor readings as JSON to telemetry topic
 * Message format: {"temp": 25.3, "voltage": 4.8, "timestamp": 1234567890, "led_state": false}
 */
void publish_telemetry() {
  if (!mqttClient.connected()) {
    return;  // Silent return if not connected (will retry next interval)
  }
  
  // Create JSON document
  JsonDocument json = create_telemetry_json();
  
  // Serialize to string
  String payload;
  serializeJson(json, payload);
  
  // Publish to MQTT broker
  bool success = mqttClient.publish(telemetry_topic, payload.c_str());
  
  if (success) {
    DEBUG_PRINT("Telemetry published: ");
    DEBUG_PRINTLN(payload);
  } else {
    DEBUG_PRINTLN("Failed to publish telemetry");
  }
}

/**
 * create_telemetry_json()
 * Constructs a JSON document with current sensor readings
 * Returns: {"temp": float, "voltage": float, "timestamp": long, "led_state": bool}
 */
JsonDocument create_telemetry_json() {
  StaticJsonDocument<256> doc;
  
  // Read sensors (simulated)
  float temperature = simulate_temperature();
  float voltage = simulate_voltage();
  unsigned long timestamp = millis();
  
  // Populate JSON
  doc["temp"] = serialized(String(temperature, 1));  // 1 decimal place
  doc["voltage"] = serialized(String(voltage, 2));   // 2 decimal places
  doc["timestamp"] = timestamp;
  doc["led_state"] = led_state;
  doc["node_id"] = NODE_ID;
  
  return doc;
}

/**
 * simulate_temperature()
 * Returns simulated temperature with random noise
 * Base: 25°C, Noise: ±3°C
 */
float simulate_temperature() {
  float base = SENSOR_TEMP_BASE;
  float noise = (random(-1000, 1000) / 1000.0) * SENSOR_TEMP_NOISE;
  return base + noise;
}

/**
 * simulate_voltage()
 * Returns simulated voltage reading with random noise
 * Base: 4.8V, Noise: ±0.3V
 */
float simulate_voltage() {
  float base = SENSOR_VOLTAGE_BASE;
  float noise = (random(-1000, 1000) / 1000.0) * SENSOR_VOLTAGE_NOISE;
  return base + noise;
}
