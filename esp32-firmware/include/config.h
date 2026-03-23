#ifndef CONFIG_H
#define CONFIG_H

// ===== NETWORK CONFIGURATION =====
// WiFi SSID and password (set to your IoT VLAN SSID)
#define WIFI_SSID "IoT-VLAN"
#define WIFI_PASSWORD "your_wifi_password"

// ===== MQTT BROKER CONFIGURATION =====
// IP address of MQTT broker (Mosquitto VM on Management VLAN)
#define MQTT_BROKER_IP "192.168.100.10"  // Change to your broker IP
#define MQTT_BROKER_PORT 1883

// MQTT credentials
#define MQTT_PASSWORD "iot_password"

// ===== HARDWARE CONFIGURATION =====
// GPIO pin for onboard LED/relay (ESP32 GPIO2 is typical)
#define LED_PIN 2

// ===== TIMING CONFIGURATION =====
// Telemetry publish interval (milliseconds)
#define TELEMETRY_INTERVAL 2000    // 2 seconds

// WiFi reconnection timing
#define WIFI_RECONNECT_MIN_INTERVAL 1000   // 1 second minimum backoff
#define WIFI_RECONNECT_MAX_INTERVAL 32000  // 32 seconds maximum backoff

// MQTT reconnection timing
#define MQTT_RECONNECT_MIN_INTERVAL 1000   // 1 second minimum backoff
#define MQTT_RECONNECT_MAX_INTERVAL 32000  // 32 seconds maximum backoff

// ===== SENSOR SIMULATION =====
// Simulated sensor base values and noise
#define SENSOR_TEMP_BASE 25.0
#define SENSOR_TEMP_NOISE 3.0        // ±3°C random variation
#define SENSOR_VOLTAGE_BASE 4.8
#define SENSOR_VOLTAGE_NOISE 0.3     // ±0.3V random variation

// ===== DEBUG =====
#define ENABLE_DEBUG 1

#if ENABLE_DEBUG
#define DEBUG_PRINT(x) Serial.print(x)
#define DEBUG_PRINTLN(x) Serial.println(x)
#else
#define DEBUG_PRINT(x)
#define DEBUG_PRINTLN(x)
#endif

#endif // CONFIG_H
