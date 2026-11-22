const express = require("express");
const router = express.Router();
const db = require("../db");

// GET /api/room-status
router.get("/", async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        idroom_status,
        room_status_unit,
        battery_room_temperature,
        battery_room_door_status,
        ups_room_temperature,
        ups_room_door_status
      FROM room_status
      ORDER BY idroom_status ASC
    `);

    const formatted = rows.map(row => ({
      roomId: row.idroom_status,
      unit: row.room_status_unit,
      battery: {
        temperature: row.battery_room_temperature,
        door: row.battery_room_door_status,
      },
      ups: {
        temperature: row.ups_room_temperature,
        door: row.ups_room_door_status,
      }
    }));

    res.json({ ok: true, data: formatted });
  } catch (err) {
    console.error("Room status error:", err);
    res.status(500).json({ ok: false, message: "Server error" });
  }
});

module.exports = router;
