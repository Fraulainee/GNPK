import React, { useEffect, useMemo, useState } from "react";
import { DoorOpen, DoorClosed, ThermometerSun } from "lucide-react";

export default function RoomStatus() {
  const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";
  const [rows, setRows] = useState([]); // API rows
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [filterUnit, setFilterUnit] = useState("All");
  const [filterRoom, setFilterRoom] = useState("All");

  useEffect(() => {
    let alive = true;

    async function load() {
      try {
        setLoading(true);
        setError("");

        const res = await fetch(`${API_BASE}/api/room-status`);
        const json = await res.json();

        if (!res.ok || !json?.ok) throw new Error(json?.message || "Failed to load");

        if (alive) setRows(Array.isArray(json.data) ? json.data : []);
      } catch (e) {
        if (alive) setError(e.message || "Something went wrong");
      } finally {
        if (alive) setLoading(false);
      }
    }

    load();
    return () => {
      alive = false;
    };
  }, []);

  // Unit dropdown options from API
  const unitOptions = useMemo(() => {
    const unique = Array.from(
      new Set(rows.map((r) => r.unit).filter((v) => v !== null && v !== undefined))
    ).sort((a, b) => Number(a) - Number(b));

    return unique.map((n) => `Unit ${n}`);
  }, [rows]);

  // Each DB row => 2 cards (Battery + UPS)
  const cards = useMemo(() => {
    const normDoor = (v) => String(v || "").trim().toLowerCase(); 

    return rows.flatMap((r) => {
      const unitLabel = `Unit ${r.unit}`;
      const roomId = r.roomId;

      const out = [];

      if (r.battery) {
        out.push({
          key: `${roomId}-${unitLabel}-battery`,
          roomId,
          unitLabel,
          roomLabel: "Battery Room",
          roomType: "battery",
          temp: Number(r.battery.temperature),
          door: normDoor(r.battery.door),
        });
      }

      if (r.ups) {
        out.push({
          key: `${roomId}-${unitLabel}-ups`,
          roomId,
          unitLabel,
          roomLabel: "UPS Room",
          roomType: "ups",
          temp: Number(r.ups.temperature),
          door: normDoor(r.ups.door),
        });
      }

      return out;
    });
  }, [rows]);

  // Apply dropdown filters
  const shown = useMemo(() => {
    return cards.filter((c) => {
      const passUnit = filterUnit === "All" || c.unitLabel === filterUnit;

      const passRoom =
        filterRoom === "All" ||
        (filterRoom === "Battery Room" && c.roomType === "battery") ||
        (filterRoom === "UPS Room" && c.roomType === "ups");

      return passUnit && passRoom;
    });
  }, [cards, filterUnit, filterRoom]);

  return (
    <div className="rs">
      <div className="rs-head">
        <div>
          <h1 className="rs-title">Room Status</h1>
          <p className="rs-subtitle">Temperature and door state per unit</p>
        </div>

        <div className="rs-toolbar">
          <div className="rs-filter">
            <label className="rs-filter-label">Filter Unit</label>
            <select
              className="rs-filter-select"
              value={filterUnit}
              onChange={(e) => setFilterUnit(e.target.value)}
            >
              <option>All</option>
              {unitOptions.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </div>

          <div className="rs-filter">
            <label className="rs-filter-label">Filter Room</label>
            <select
              className="rs-filter-select"
              value={filterRoom}
              onChange={(e) => setFilterRoom(e.target.value)}
            >
              <option>All</option>
              <option>Battery Room</option>
              <option>UPS Room</option>
            </select>
          </div>
        </div>
      </div>

      {loading && <div className="rs-state">Loading room status…</div>}
      {error && <div className="rs-state error">Error: {error}</div>}

      {!loading && !error && (
        <div className="rs-grid">
          {shown.map((c) => (
            <RoomCard key={c.key} card={c} />
          ))}
        </div>
      )}
    </div>
  );
}

function RoomCard({ card }) {
  const isOpen = card.door === "open";
  const temp = Number.isFinite(card.temp) ? card.temp : 0;

  const tempLevel = temp >= 30 ? "crit" : temp >= 28 ? "warn" : "ok";

  return (
    <div className={`rs-card ${card.roomType}`}>
      <div className="rs-card-top">
        <div className="rs-unit">
          {card.unitLabel}
          <span className={`rs-room-pill ${card.roomType}`}>{card.roomLabel}</span>
        </div>

        <div className="rs-badges">
          <span className={`rs-badge ${tempLevel}`}>
            <ThermometerSun size={14} />
            {temp.toFixed(2)}°C
          </span>

          <span className={`rs-badge ${isOpen ? "door-open" : "door-closed"}`}>
            {isOpen ? <DoorOpen size={14} /> : <DoorClosed size={14} />}
            {isOpen ? "OPEN" : "CLOSED"}
          </span>
        </div>
      </div>

      <div className="rs-body">
        <div className="rs-metric">
          <div className="rs-metric-label">Temperature</div>
          <div className="rs-metric-value">{temp.toFixed(2)}°C</div>
          <div className={`rs-meter ${tempLevel}`}>
            <div
              className="rs-meter-fill"
              style={{ width: `${Math.min(100, Math.max(0, temp))}%` }}
            />
          </div>
        </div>

        <div className="rs-metric">
          <div className="rs-metric-label">Door Status</div>
          <div className={`rs-metric-value ${isOpen ? "open" : "closed"}`}>
            {isOpen ? "OPEN" : "CLOSED"}
          </div>

          <div className={`rs-door-indicator ${isOpen ? "open" : "closed"}`}>
            <div className="rs-dot" />
            <span>{isOpen ? "Access detected" : "Secured"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
