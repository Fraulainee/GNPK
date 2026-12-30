// RECEIVER: Arduino Uno + LoRa E22
// Prints each received message in the Serial Monitor (115200 baud).
//
// Wiring
//   LoRa TXD -> pin 2
//   LoRa RXD -> leave on pin 3; the sketch does not drive it
//   LoRa M0  <- pin 8
//   LoRa M1  <- pin 9
//   LoRa VCC -> 3.3V, GND -> GND

#include <SoftwareSerial.h>

const int PIN_M0 = 8;
const int PIN_M1 = 9;

// (receive pin, send pin). Pin 4 is unused: this board never sends, so
// no 5 V signal reaches the radio's 3.3 V input.
SoftwareSerial lora(2, 4);

char line[128];
int length = 0;

void setup() {
  pinMode(PIN_M0, OUTPUT);
  pinMode(PIN_M1, OUTPUT);
  digitalWrite(PIN_M0, LOW);  // normal mode
  digitalWrite(PIN_M1, LOW);

  Serial.begin(115200);
  lora.begin(9600);  // E22 factory serial speed
  Serial.println(F("Receiver ready. Waiting for data..."));
}

void loop() {
  while (lora.available()) {
    char c = lora.read();

    if (c == '\n') {
      line[length] = '\0';
      Serial.println(line);
      length = 0;
    } else if (c != '\r') {
      if (length < (int)sizeof(line) - 1) {
        line[length++] = c;
      } else {
        length = 0;  // too long: must be noise, start again
      }
    }
  }
}
