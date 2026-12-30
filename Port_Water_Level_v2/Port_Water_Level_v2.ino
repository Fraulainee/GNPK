// SENDER: Arduino Mega 2560 + DFRobot RS485 Shield (DFR0259)
//         + URM12 distance sensor (SEN0310) + Tiny RTC (DS1307) + LoRa E22
//
// Wiring
//   LoRa TXD -> Mega pin 19 (RX1)
//   LoRa RXD <- Mega pin 18 (TX1) through a divider:
//               pin18 --[1k]--+-- LoRa RXD
//                             +--[2k]-- GND
//   LoRa M0  <- pin 8
//   LoRa M1  <- pin 9
//   Clock SDA -> pin 20, SCL -> pin 21, VCC -> 5V, GND -> GND
//   Sensor    -> RS485 shield A/B (white = power 9 to 24 V, thin black = GND,
//                orange = A, brown = B)
//
// Shield switches: AUTO.  OFF to upload, ON to run.
// Serial Monitor: 19200 baud (the shield shares the USB serial port).

#include <Wire.h>
#include <RTClib.h>
#include <ArduinoRS485.h>
#include <ArduinoModbus.h>

const unsigned long SEND_INTERVAL = 300000UL;  // 5 minutes
const unsigned long READ_INTERVAL = 2000UL;    // read the sensor every 2 s
const int STATION_ID = 201;

const int PIN_M0 = 8;
const int PIN_M1 = 9;
const int PIN_SET_CLOCK = 10;  // hold to GND during power-on to set the clock

// URM12 registers (from DFRobot's reference page)
const int REG_PID = 0x00;
const int REG_DISTANCE = 0x05;  // 1 step = 1 cm
const int REG_CONTROL = 0x08;
const uint16_t CONTROL_PASSIVE = 0x04;  // measure only when asked
const uint16_t CONTROL_TRIGGER = 0x08;  // measure once

const float MIN_CM = 70;
const float MAX_CM = 1500;

RTC_DS1307 rtc;
bool clockFound = false;

int sensorAddress = 0;  // 0 = not found yet
float distanceCm = 0;
const char *status = "NO_SENSOR";

unsigned long lastRead = 0;
unsigned long lastSend = 0;
bool firstSendDone = false;

// Anything printed here also reaches the RS485 bus, so wait afterwards
void finishPrint() {
  Serial.flush();
  delay(10);
}

// Try the address from the old sketch (0x0B), then the factory one (0x0C)
void findSensor() {
  const int candidates[] = {0x0B, 0x0C};
  for (int i = 0; i < 2; i++) {
    if (ModbusRTUClient.requestFrom(candidates[i], HOLDING_REGISTERS, REG_PID, 1)) {
      sensorAddress = candidates[i];
      Serial.print(F("Sensor found at address "));
      Serial.println(sensorAddress);
      finishPrint();
      return;
    }
    delay(50);
  }
  Serial.println(F("Sensor not answering. Check power, A/B and shield switches."));
  finishPrint();
}

void readSensor() {
  if (sensorAddress == 0) {
    findSensor();
    if (sensorAddress == 0) {
      status = "NO_SENSOR";
      return;
    }
  }

  // Ask for one measurement, wait, then read it
  if (!ModbusRTUClient.holdingRegisterWrite(sensorAddress, REG_CONTROL,
                                            CONTROL_PASSIVE | CONTROL_TRIGGER)) {
    status = "NO_SENSOR";
    sensorAddress = 0;
    return;
  }
  delay(350);

  if (!ModbusRTUClient.requestFrom(sensorAddress, HOLDING_REGISTERS, REG_DISTANCE, 1)) {
    status = "NO_SENSOR";
    sensorAddress = 0;
    return;
  }
  uint16_t raw = ModbusRTUClient.read();

  if (raw == 0xFFFF) {
    status = "BAD_READING";
    return;
  }

  distanceCm = raw;
  status = (distanceCm < MIN_CM || distanceCm > MAX_CM) ? "OUT_OF_RANGE" : "OK";
}

// Writes one message as a single line of JSON
void writeMessage(Print &out, const char *timeText) {
  out.print(F("{\"ID\":"));
  out.print(STATION_ID);
  out.print(F(",\"D&T\":\""));
  out.print(timeText);
  out.print(F("\",\"distance_cm\":"));
  if (strcmp(status, "OK") == 0 || strcmp(status, "OUT_OF_RANGE") == 0) {
    out.print(distanceCm, 0);
  } else {
    out.print(F("null"));
  }
  out.print(F(",\"status\":\""));
  out.print(status);
  out.println(F("\"}"));
}

// Asks the LoRa module for its settings. A reply proves that power, TXD,
// RXD, M0 and M1 are all wired correctly. Nothing is changed or transmitted.
void checkRadio() {
  const byte request[] = {0xC1, 0x00, 0x09};  // read 9 settings registers
  digitalWrite(PIN_M1, HIGH);                 // settings mode
  delay(500);
  while (Serial1.available()) Serial1.read();
  Serial1.write(request, sizeof(request));
  byte reply[12];
  Serial1.setTimeout(1000);
  int count = Serial1.readBytes(reply, sizeof(reply));
  digitalWrite(PIN_M1, LOW);                  // back to normal mode
  delay(500);

  Serial.print(F("LoRa settings reply:"));
  for (int i = 0; i < count; i++) {
    Serial.print(' ');
    if (reply[i] < 0x10) Serial.print('0');
    Serial.print(reply[i], HEX);
  }
  if (count == 0) Serial.print(F(" none"));
  Serial.println();
  finishPrint();
}

void sendReading() {
  char timeText[20] = "no-clock";
  if (clockFound && rtc.isrunning()) {
    DateTime now = rtc.now();
    snprintf(timeText, sizeof(timeText), "%04d-%02d-%02d %02d:%02d:%02d",
             now.year(), now.month(), now.day(),
             now.hour(), now.minute(), now.second());
  }

  writeMessage(Serial1, timeText);  // to LoRa
  Serial.print(F("Sent: "));
  writeMessage(Serial, timeText);   // to computer
  finishPrint();
}

void setup() {
  // Normal LoRa mode: M0 and M1 LOW
  pinMode(PIN_M0, OUTPUT);
  pinMode(PIN_M1, OUTPUT);
  digitalWrite(PIN_M0, LOW);
  digitalWrite(PIN_M1, LOW);
  Serial1.begin(9600);  // E22 factory serial speed

  ModbusRTUClient.begin(19200);  // this also starts Serial at 19200

  pinMode(PIN_SET_CLOCK, INPUT_PULLUP);
  clockFound = rtc.begin();
  if (clockFound) {
    // Uses the time the sketch was compiled
    if (digitalRead(PIN_SET_CLOCK) == LOW) {
      rtc.adjust(DateTime(F(__DATE__), F(__TIME__)));
      Serial.println(F("Clock set"));
    }
    if (!rtc.isrunning()) {
      Serial.println(F("Clock is not running. Set it with the pin 10 button."));
    }
  } else {
    Serial.println(F("Clock not found"));
  }
  finishPrint();

  delay(2000);  // let the sensor and radio start
  checkRadio();
}

void loop() {
  unsigned long now = millis();

  if (now - lastRead >= READ_INTERVAL) {
    lastRead = now;
    readSensor();
    Serial.print(F("Reading: "));
    writeMessage(Serial, "-");
    finishPrint();
  }

  // Send once right after start (for testing), then every 5 minutes
  if ((!firstSendDone && lastRead != 0) || now - lastSend >= SEND_INTERVAL) {
    firstSendDone = true;
    lastSend = now;
    sendReading();
  }
}
