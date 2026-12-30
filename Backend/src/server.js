require("dotenv").config();
const path = require("path");
const express = require("express");
const cors = require("cors");

const roomStatusRoutes = require("./routes/roomStatus");
const waterLevel = require("./waterLevel");

const app = express();
app.disable("x-powered-by");

// Basic security headers (no extra dependency)
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "no-referrer");
  next();
});

// CORS: the built site is served from this same server, so it needs no CORS.
// Only allow the origins listed in CORS_ORIGINS (e.g. the Vite dev server).
const allowedOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);
app.use(cors({ origin: allowedOrigins.length ? allowedOrigins : false }));
app.use(express.json());

// API routes
app.use("/api/room-status", roomStatusRoutes);
app.use("/api/water-level", waterLevel.router);
app.use("/api", (req, res) => res.status(404).json({ ok: false, message: "Not found" }));

// Serve the built frontend (run `npm run build` in the project root first)
const distDir = path.join(__dirname, "..", "..", "dist");
app.use(express.static(distDir));
// SPA fallback: let React Router handle any other GET route
app.use((req, res, next) => {
  if (req.method !== "GET") return next();
  res.sendFile(path.join(distDir, "index.html"), (err) => {
    if (err) res.status(404).send("Frontend not built. Run `npm run build` in the project root.");
  });
});

// Start server (ONLY HERE)
const PORT = process.env.PORT || 5000;
// Listen on localhost only; the tunnel connects to it from this same PC.
const HOST = process.env.HOST || "127.0.0.1";

app.listen(PORT, HOST, (err) => {
  if (err) throw err;
  waterLevel.start(); // only the server that got the port reads the receiver
  console.log(`Server running at http://${HOST}:${PORT}`);
});
