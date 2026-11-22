require("dotenv").config();
const express = require("express");
const cors = require("cors");

const roomStatusRoutes = require("./routes/roomStatus");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Root (dashboard handled by frontend for now)
app.get("/", (req, res) => res.send("Backend server is running!"));

// API routes
app.use("/api/room-status", roomStatusRoutes);

// Start server (ONLY HERE)
const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || "0.0.0.0";

app.listen(PORT, HOST, () => {
  console.log(`Server running at http://${HOST}:${PORT}`);
});
