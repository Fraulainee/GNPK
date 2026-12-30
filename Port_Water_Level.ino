
#include <Wire.h>
#include <ArduinoJson.h>
#include <SoftwareSerial.h>
#include "Arduino.h"
#include "LoRa_E22.h"
#include "RTClib.h"
#include <ArduinoModbus.h>
#include <ArduinoRS485.h>

// ==========================================
// USER CONFIGURATION
// ==========================================

// LoRa transmission interval in milliseconds
const unsigned long LORA_SEND_INTERVAL = 300000UL; // 5 minutes

// ==========================================
// LoRa E22 Configuration
// ==========================================

LoRa_E22 e22ttl(2, 3);

unsigned long previousLoRaTime = 0;

// ==========================================
// RTC Configuration
// ==========================================

RTC_DS3231 rtc;

String DT;
int trig;

// ==========================================
// Water Distance Sensor Configuration
// ==========================================

#define slave_addr 0x0b

#define TEMP_CONFIG_BIT  (0x03)
#define MEASURE_MODE_BIT (0x01 << 2)
#define MEASURE_TRIG_BIT (0x01 << 3)

int distance = 0;

typedef enum
{
  PID,
  VID,
  SLAVE_ADDR,
  COM_BAUDRATE,
  COM_PARITY_STOP,
  DISTANCE,
  INTERNAL_TEMP,
  EXTERN_TEMP,
  CR
} regindex;

volatile uint16_t cr_t = 0;
volatile uint16_t dist_t;

// ==========================================
// Modbus Read Function
// ==========================================

uint16_t read_data(uint16_t addr_t, uint16_t reg)
{
  uint16_t data_t;

  if (!ModbusRTUClient.requestFrom(
      addr_t, HOLDING_REGISTERS, reg, 1))
  {
    data_t = 0xffff;
  }
  else
  {
    data_t = ModbusRTUClient.read();
  }

  return data_t;
}

// ==========================================
// Modbus Write Function
// ==========================================

uint16_t write_data(
    uint16_t addr_t,
    uint16_t reg,
    uint16_t data)
{
  if (!ModbusRTUClient.holdingRegisterWrite(
      addr_t, reg, data))
  {
    return 0;
  }

  return 1;
}

// ==========================================
// Setup
// ==========================================

void setup()
{
  Serial.begin(9600);
  Wire.begin();

  // Initialize Modbus
  ModbusRTUClient.begin(19200);

  cr_t |= MEASURE_MODE_BIT;
  cr_t &= ~(uint16_t)TEMP_CONFIG_BIT;

  write_data(slave_addr, CR, cr_t);

  delay(100);

  // RTC trigger configuration
  pinMode(10, INPUT_PULLUP);
  trig = digitalRead(10);

  // Initialize RTC
  if (!rtc.begin())
  {
    Serial.println("Couldn't find RTC");
    while (1) delay(10);
  }

  // Update RTC if trigger is LOW
  if (trig == LOW)
  {
    rtc.adjust(DateTime(F(__DATE__), F(__TIME__)));
    Serial.println("Time Updated");
  }

  // ========================================
  // Initialize LoRa E22
  // ========================================

  pinMode(8, OUTPUT);
  pinMode(9, OUTPUT);

  digitalWrite(9, LOW);  // M1
  digitalWrite(8, LOW);  // M0

  delay(500);

  e22ttl.begin();

  delay(2000);

  // Start LoRa transmission timer
  previousLoRaTime = millis();

  Serial.println("Water Monitoring Started");
  Serial.println("LoRa E22 Initialized");
}

// ==========================================
// Main Loop
// ==========================================

void loop()
{
  // ----------------------------------------
  // 1. CONTINUOUS DISTANCE READING
  // ----------------------------------------

  water();

  // ----------------------------------------
  // 2. INDEPENDENT LoRa TRANSMISSION
  // ----------------------------------------

  unsigned long currentTime = millis();

  if (currentTime - previousLoRaTime >= LORA_SEND_INTERVAL)
  {
    previousLoRaTime = currentTime;

    // Get timestamp only when transmitting
    DnT();

    // Transmit latest sensor reading
    sendWeatherLoRa();
  }

  // Original sensor loop delay
  delay(500);
}

// ==========================================
// LoRa Transmission
// ==========================================

void sendWeatherLoRa()
{
  StaticJsonDocument<512> jsonDoc;

  jsonDoc["ID"] = 201;
  jsonDoc["D&T"] = DT;
  jsonDoc["Water Distance"] =
      String(distance) + " cm";

  String jsonString;
  serializeJson(jsonDoc, jsonString);

  // Send through LoRa E22
  e22ttl.sendMessage(jsonString);

  Serial.print("LoRa Data Sent: ");
  Serial.println(jsonString);
}

// ==========================================
// RTC Date and Time
// Used only for timestamp
// ==========================================

void DnT()
{
  DateTime now = rtc.now();

  DT = String(now.year()) + "/" +
       String(now.month()) + "/" +
       String(now.day()) + "," +
       String(now.hour()) + ":" +
       String(now.minute()) + ":" +
       String(now.second());
}

// ==========================================
// Water Distance Reading
// Original sensor reading function
// ==========================================

void water()
{
  cr_t |= MEASURE_TRIG_BIT;

  write_data(slave_addr, CR, cr_t);

  dist_t = read_data(slave_addr, DISTANCE);

  if (dist_t <= 100)
  {
    distance = 100;
  }
  else if (dist_t > 1500)
  {
    distance = 1500;
  }
  else
  {
    distance = dist_t;
  }
}
