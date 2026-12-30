// Real water level readings: listens to the Uno receiver on USB, stores what it
// hears, and serves it to the web app. The Arduino Serial Monitor for the Uno
// must be closed, or the two will steal characters from each other.
const fs = require("fs");
const path = require("path");
const readline = require("readline");
const { spawn, execFileSync } = require("child_process");
const express = require("express");
const { SerialPort } = require("serialport");
const db = require("./db");

const SLOT_MS = 5 * 60 * 1000;
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;
const RETRY_MS = 5000;
const SAVE_MS = 5000;
const BATCH = 1000;
const PHT_MS = 8 * 60 * 60 * 1000;
const FILE = process.env.WATER_LOG || path.join(__dirname, "..", "data", "water-level.jsonl");

// The by-id name stays the same when /dev/ttyACM numbers change
function findPort() {
  if (process.env.WATER_PORT) return process.env.WATER_PORT;
  const dir = "/dev/serial/by-id";
  if (!fs.existsSync(dir)) return null;
  const uno = fs.readdirSync(dir).find((n) => /arduino/i.test(n) && !/mega|2560|_0042|_0010/i.test(n));
  return uno ? path.join(dir, uno) : null;
}

// "104 cm" -> 104, "no reading" -> null; anything else is not a reading
function parseLine(line) {
  const start = line.indexOf("{");
  if (start < 0) return undefined;
  try {
    const msg = JSON.parse(line.slice(start));
    if (msg.ID !== 201 || typeof msg["Water Distance"] !== "string") return undefined;
    const m = /^(\d+) cm$/.exec(msg["Water Distance"]);
    return m ? Number(m[1]) : null;
  } catch {
    return undefined; // garbled on the air
  }
}

let readings = []; // { ts, cm }, oldest first; ts = time received
let connected = false;
let unsaved = []; // not yet confirmed in MySQL
let dbError = null;

function load() {
  if (!fs.existsSync(FILE)) return;
  const all = fs.readFileSync(FILE, "utf8").split("\n").flatMap((l) => {
    try {
      return [JSON.parse(l)];
    } catch {
      return [];
    }
  });
  unsaved = all.slice(); // rows MySQL already has are skipped on insert
  const since = Date.now() - KEEP_MS;
  readings = all.filter((r) => r.ts >= since);
}

// Copies readings into MySQL. While it is down they wait here, and the log file
// brings them back after a restart, so none are lost.
async function save() {
  try {
    while (unsaved.length) {
      const batch = unsaved.slice(0, BATCH);
      const rows = batch.map((r) => [r.ts, new Date(r.ts + PHT_MS).toISOString().slice(0, 23).replace("T", " "), r.cm]);
      await db.query("INSERT IGNORE INTO water_level (ts_ms, recorded_at, cm) VALUES ?", [rows]);
      unsaved.splice(0, batch.length);
    }
    if (dbError) console.log("Water level database: saving again");
    dbError = null;
  } catch (err) {
    if (err.message !== dbError) console.error("Water level database:", err.message);
    dbError = err.message;
  }
  setTimeout(save, SAVE_MS);
}

function add(cm) {
  const r = { ts: Date.now(), cm };
  readings.push(r);
  unsaved.push(r);
  while (readings[0].ts < r.ts - KEEP_MS) readings.shift();
  fs.appendFile(FILE, JSON.stringify(r) + "\n", (err) => err && console.error("Water log:", err.message));
}

function receive(input, port) {
  connected = true;
  console.log(`Water level receiver: listening on ${port}`);
  readline.createInterface({ input }).on("line", (line) => {
    const cm = parseLine(line);
    if (cm !== undefined) add(cm);
  });
}

// The Uno's USB ids (Arduino vendor, not one of the Mega's product ids)
async function findComPort() {
  if (process.env.WATER_PORT) return process.env.WATER_PORT;
  const uno = (await SerialPort.list()).find(
    (p) => /^(2341|2a03)$/i.test(p.vendorId) && !/^(0010|0042)$/.test(p.productId)
  );
  return uno ? uno.path : null;
}

// Windows has no stty or /dev, so the COM port is opened with the serialport package
let lastError = null;
async function listenWindows() {
  const retry = () => setTimeout(listenWindows, RETRY_MS);
  const fail = (err) => {
    // said once, not on every retry
    if (err.message !== lastError) console.error("Water level receiver:", err.message);
    lastError = err.message;
  };
  try {
    const port = await findComPort();
    if (!port) return retry();
    const serial = new SerialPort({ path: port, baudRate: 115200, autoOpen: false });
    serial.on("error", fail);
    serial.open((err) => {
      if (err) {
        fail(err); // e.g. "Access denied" while the Serial Monitor has the port
        return retry();
      }
      lastError = null;
      serial.on("close", () => {
        connected = false;
        retry();
      });
      receive(serial, port);
    });
  } catch (err) {
    fail(err);
    retry();
  }
}

function listen() {
  if (process.platform === "win32") return listenWindows();
  const port = findPort();
  const retry = () => setTimeout(listen, RETRY_MS);
  if (!port || !fs.existsSync(port)) return retry();
  try {
    if (fs.statSync(port).isCharacterDevice()) execFileSync("stty", ["-F", port, "115200", "raw", "-echo"]);
  } catch (err) {
    console.error("Water level receiver:", err.message);
    return retry();
  }
  const cat = spawn("cat", [port]);
  receive(cat.stdout, port);
  cat.on("close", () => {
    connected = false;
    retry();
  });
}

// Means of the finished 5-minute slots; a slot is named by the time it ends
function averages(now) {
  const slots = new Map();
  for (const { ts, cm } of readings) {
    const end = Math.ceil(ts / SLOT_MS) * SLOT_MS;
    if (cm === null || end > now) continue;
    const s = slots.get(end) ?? { sum: 0, n: 0 };
    s.sum += cm;
    s.n += 1;
    slots.set(end, s);
  }
  return [...slots].map(([ts, s]) => ({ ts, cm: +(s.sum / s.n).toFixed(1), n: s.n }));
}

// Every reading since Philippine midnight, for the live monitor's day graph
function today(now, until) {
  const DAY_MS = 24 * 60 * 60 * 1000;
  const midnight = Math.floor((now + PHT_MS) / DAY_MS) * DAY_MS - PHT_MS;
  return readings.filter((r) => r.cm !== null && r.ts >= midnight && r.ts <= until);
}

const router = express.Router();
// ?have=<slot> skips the averages and today's graph when the page already has them
router.get("/", (req, res) => {
  const now = Date.now();
  res.setHeader("Cache-Control", "no-store");
  const slotStart = Math.floor(now / SLOT_MS) * SLOT_MS;
  res.json({
    now,
    connected,
    latest: readings[readings.length - 1] ?? null,
    current: readings.slice(readings.findLastIndex((r) => r.ts <= slotStart) + 1), // not yet averaged
    slot: slotStart,
    ...(Number(req.query.have) === slotStart ? {} : { averages: averages(now), today: today(now, slotStart) }),
  });
});

function start() {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  load();
  save();
  listen();
}

module.exports = { router, start };
