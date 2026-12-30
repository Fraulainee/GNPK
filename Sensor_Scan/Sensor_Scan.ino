// Tries every Modbus address at the common speeds to find the sensor.
// Serial Monitor: 19200 baud. Shield: OFF to upload, ON and AUTO to run.
// This only reads; it changes no sensor settings.
#include <ArduinoRS485.h>
#include <ArduinoModbus.h>

const long SPEEDS[] = {19200, 9600, 38400, 57600, 115200, 4800, 2400};

// The monitor shares the serial port with the sensor, so switch back to 19200
void say(const String &text) {
  Serial.begin(19200);
  Serial.println(text);
  Serial.flush();
  delay(20);
  Serial.end();
}

void setup() {
  delay(2000);
}

void loop() {
  int found = 0;
  say("Scan started (about 5 minutes)");

  for (long speed : SPEEDS) {
    say("Trying speed " + String(speed));
    ModbusRTUClient.begin(speed);
    ModbusRTUClient.setTimeout(100);

    for (int address = 1; address <= 247; address++) {
      if (ModbusRTUClient.requestFrom(address, HOLDING_REGISTERS, 0, 1)) {
        ModbusRTUClient.end();
        say("FOUND: address " + String(address) + " at speed " + String(speed));
        found++;
        ModbusRTUClient.begin(speed);
        ModbusRTUClient.setTimeout(100);
      }
    }
    ModbusRTUClient.end();
  }

  say(found ? "Scan finished." : "Scan finished: nothing answered. Check wiring.");
  delay(10000);
}
