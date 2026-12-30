// LORA TEST: Arduino Uno + LoRa E22 (receiver wiring). Serial Monitor: 115200.
//
//   LoRa TXD -> pin 2      LoRa RXD -> pin 3
//   LoRa M0  -> pin 8      LoRa M1  -> pin 9
//   LoRa VCC -> 3.3V       LoRa GND -> GND
//
// 1. Asks the LoRa for its settings (proves power and wiring).
// 2. Prints dummy SAMPLE lines (these do NOT come from the radio).
//    Anything really received is printed as RADIO.

#include <SoftwareSerial.h>

const int PIN_RXD = 3;  // to LoRa RXD
const int PIN_M0 = 8;
const int PIN_M1 = 9;

SoftwareSerial lora(2, 4);  // receive on 2; pin 4 is unused

// The LoRa inputs are 3.3 V, so never drive them to 5 V: pull LOW, or
// let go and let the module's own pull-up make them HIGH.
void release(int pin) { pinMode(pin, INPUT); }
void pullLow(int pin) {
  digitalWrite(pin, LOW);
  pinMode(pin, OUTPUT);
}

// Direct port access (pin 3 = PD3) keeps the 9600 baud timing accurate
void sendByte(byte value) {
  unsigned int frame = (0x200 | value) << 1;  // start, 8 data, stop
  PORTD &= ~_BV(3);
  noInterrupts();
  for (int i = 0; i < 10; i++) {
    if (frame & 1) DDRD &= ~_BV(3);  // let go = HIGH
    else DDRD |= _BV(3);                    // pull LOW
    frame >>= 1;
    delayMicroseconds(103);
  }
  interrupts();
  delayMicroseconds(200);
}

// Pull a wire LOW, let go, and see whether the module pulls it back HIGH
void showPin(const __FlashStringHelper *name, int pin) {
  if (pin != 2) {
    pullLow(pin);
    delay(5);
    release(pin);
  }
  delay(20);
  Serial.print(name);
  Serial.println(digitalRead(pin) ? F("HIGH") : F("LOW"));
}

void checkRadio() {
  pullLow(PIN_M0);
  release(PIN_M1);  // M1 high = settings mode
  delay(500);
  while (lora.available()) lora.read();

  sendByte(0xC1);  // read 9 settings registers; changes nothing
  sendByte(0x00);
  sendByte(0x09);

  byte reply[12];
  lora.setTimeout(1000);
  int count = lora.readBytes(reply, sizeof(reply));

  Serial.print(F("LoRa settings reply:"));
  for (int i = 0; i < count; i++) {
    Serial.print(' ');
    if (reply[i] < 0x10) Serial.print('0');
    Serial.print(reply[i], HEX);
  }
  if (count == 0) Serial.print(F(" none"));
  Serial.println();

  if (count == 12 && reply[0] == 0xC1) {
    Serial.println(F("RESULT: Uno LoRa module answers. Wiring is OK."));
    Serial.print(F("Channel: "));
    Serial.println(reply[8]);
  } else {
    // Second try with M0 and M1 both HIGH. Any reply shows the module is alive.
    release(PIN_M0);
    delay(500);
    while (lora.available()) lora.read();
    sendByte(0xC1);
    sendByte(0x00);
    sendByte(0x09);
    int n = lora.readBytes(reply, sizeof(reply));
    pullLow(PIN_M0);
    if (n > 0) {
      Serial.println(F("RESULT: module is alive (answers with M0=M1=HIGH), but"));
      Serial.println(F("its settings could not be read. Check the model number."));
    } else {
      Serial.println(F("RESULT: no answer. Check VCC, GND, TXD, RXD, M0, M1."));
    }
  }

  pullLow(PIN_M1);  // back to normal mode
  delay(500);
}

void setup() {
  Serial.begin(115200);
  lora.begin(9600);
  release(PIN_RXD);
  delay(1000);
  showPin(F("LoRa TXD (pin 2): "), 2);
  showPin(F("LoRa RXD (pin 3): "), PIN_RXD);
  showPin(F("LoRa M0  (pin 8): "), PIN_M0);
  showPin(F("LoRa M1  (pin 9): "), PIN_M1);
  checkRadio();
}

unsigned long lastSample = 0;
int sampleNumber = 0;

void loop() {
  while (lora.available()) {
    static bool newLine = true;
    char c = lora.read();
    if (newLine) Serial.print(F("RADIO: "));
    Serial.write(c);
    newLine = (c == '\n');
  }

  if (sampleNumber < 5 && millis() - lastSample >= 2000) {
    lastSample = millis();
    sampleNumber++;
    Serial.print(F("SAMPLE (dummy, not radio): {\"ID\":201,\"distance_cm\":"));
    Serial.print(100 + sampleNumber * 10);
    Serial.println(F(",\"status\":\"OK\"}"));
  }
}
