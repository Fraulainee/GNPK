// Port_Water_Level.ino, adapted to the present Mega wiring.
// Serial Monitor: 9600 baud.  Shield switches: OFF to upload, ON to run.
//
//   LoRa TXD -> pin 19    LoRa RXD <- pin 18 (through the 1k/2k divider)
//   LoRa M0  <- pin 8     LoRa M1  <- pin 9
//   Clock SDA -> 20, SCL -> 21
//   Sensor    -> RS485 shield A/B

#include <Wire.h>
#include "RTClib.h"
#include <ArduinoRS485.h>
#include <ArduinoModbus.h>

// ==========================================
// USER CONFIGURATION
// ==========================================

const unsigned long LORA_SEND_INTERVAL = 5000UL;  // 5 seconds

unsigned long previousLoRaTime = 0;

RTC_DS1307 rtc;  // Tiny RTC
bool clockFound = false;

// ==========================================
// Water Distance Sensor Configuration
// ==========================================

#define TEMP_CONFIG_BIT  (0x03)
#define MEASURE_MODE_BIT (0x01 << 2)
#define MEASURE_TRIG_BIT (0x01 << 3)

const int DISTANCE_REG = 0x05;
const int CONTROL_REG = 0x08;

int slaveAddr = 0x0B;  // the other one tried is 0x0C (factory setting)
int distance = -1;     // -1 = no reading

// ==========================================
// Water Distance Reading
// ==========================================

void water() {
  uint16_t control = MEASURE_MODE_BIT & ~TEMP_CONFIG_BIT;

  if (ModbusRTUClient.holdingRegisterWrite(slaveAddr, CONTROL_REG,
                                           control | MEASURE_TRIG_BIT)) {
    delay(350);  // let the measurement finish
    if (ModbusRTUClient.requestFrom(slaveAddr, HOLDING_REGISTERS,
                                    DISTANCE_REG, 1)) {
      uint16_t raw = ModbusRTUClient.read();
      if (raw != 0xFFFF) {
        distance = constrain((long)raw, 100L, 1500L);
        return;
      }
    }
  }

  // A failed read is reported as such, never as a distance
  distance = -1;
  slaveAddr = (slaveAddr == 0x0B) ? 0x0C : 0x0B;  // try the other next time
}

// ==========================================
// LoRa Transmission
// ==========================================

String timeStamp() {
  if (!clockFound || !rtc.isrunning()) return "no-clock";

  DateTime now = rtc.now();
  return String(now.year()) + "/" + String(now.month()) + "/" +
         String(now.day()) + "," + String(now.hour()) + ":" +
         String(now.minute()) + ":" + String(now.second());
}

void sendWeatherLoRa() {
  String json = "{\"ID\":201,\"D&T\":\"" + timeStamp() +
                "\",\"Water Distance\":\"" +
                (distance < 0 ? String("no reading") : String(distance) + " cm") +
                "\"}";

  Serial1.println(json);  // the receiver needs the end of line

  Serial.print(F("LoRa Data Sent: "));
  Serial.println(json);
  Serial.flush();
}

// ==========================================
// Setup
// ==========================================

void setup() {
  pinMode(8, OUTPUT);
  pinMode(9, OUTPUT);
  digitalWrite(8, LOW);  // M0
  digitalWrite(9, LOW);  // M1
  Serial1.begin(9600);   // LoRa E22

  ModbusRTUClient.begin(9600);  // sensor speed; also starts Serial at 9600

  pinMode(10, INPUT_PULLUP);  // hold to GND to set the clock
  clockFound = rtc.begin();
  if (!clockFound) {
    Serial.println(F("Couldn't find RTC"));  // carry on without it
  } else if (digitalRead(10) == LOW) {
    rtc.adjust(DateTime(F(__DATE__), F(__TIME__)));
    Serial.println(F("Time Updated"));
  }

  delay(2000);
  previousLoRaTime = millis();  // start the send timer
  Serial.println(F("Water Monitoring Started"));
  Serial.flush();
}

// ==========================================
// Main Loop
// ==========================================

void loop() {
  water();

  Serial.print(F("Distance: "));
  if (distance < 0) Serial.println(F("no reading"));
  else Serial.println(distance);
  Serial.flush();

  // Send every 5 seconds; the web app makes the 5-minute averages
  if (millis() - previousLoRaTime >= LORA_SEND_INTERVAL) {
    previousLoRaTime = millis();
    sendWeatherLoRa();
  }

  delay(500);
}
