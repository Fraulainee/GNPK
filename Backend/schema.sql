-- Run once in MySQL Workbench, logged in as root (File > Open SQL Script, then the lightning button).
-- Safe to run again: it does not delete anything.
CREATE DATABASE IF NOT EXISTS gnpkdb;
USE gnpkdb;

-- Every reading heard from the receiver. cm is NULL when the sensor reported "no reading".
CREATE TABLE IF NOT EXISTS water_level (
  ts_ms       BIGINT      NOT NULL PRIMARY KEY,  -- time received, Unix milliseconds
  recorded_at DATETIME(3) NOT NULL,              -- the same moment in Philippine time
  cm          SMALLINT    NULL,                  -- measured distance
  INDEX (recorded_at)
);

-- 5-minute averages of the distance, each named by the time its slot ends (Philippine time)
CREATE OR REPLACE VIEW water_level_5min AS
SELECT DATE_ADD('1970-01-01 08:00:00', INTERVAL CEIL(ts_ms / 300000) * 300 SECOND) AS slot_end,
       ROUND(AVG(cm), 1) AS avg_cm,
       COUNT(cm) AS readings
FROM water_level
WHERE cm IS NOT NULL
GROUP BY slot_end;

-- One row per unit, read by the Room Status page. Door values are 'open' or 'closed'.
CREATE TABLE IF NOT EXISTS room_status (
  idroom_status            INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
  room_status_unit         INT          NOT NULL,
  battery_room_temperature DECIMAL(5,2) NULL,
  battery_room_door_status VARCHAR(10)  NULL,
  ups_room_temperature     DECIMAL(5,2) NULL,
  ups_room_door_status     VARCHAR(10)  NULL
);
