import React, { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from "recharts";

// Single overlay for ALL camera windows
const OVERLAY_SRC = "/overlays/cam-overlay-1.jpg";

// If you already have SelectBox in another file, keep using yours.
// This one matches your existing CSS classes (pg-select, pg-select-btn, etc.)
function SelectBox({ label, value, onChange, options = [], full = false }) {
  return (
    <div className={`pg-select ${full ? "full" : ""}`}>
      <div className="pg-select-btn">
        <span className="pg-select-label">{label}</span>
        <span className="pg-select-value">{value}</span>
        <span className="pg-select-caret">▼</span>
      </div>
      <select
        className="pg-native-select"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </div>
  );
}

// Small “gauge-like” icon (SVG)
function GaugeIcon({ value = 0, min = 0, max = 200, level = "ok" }) {
  const clamped = Math.max(min, Math.min(max, value));
  const ratio = (clamped - min) / (max - min);
  // rotate needle from -90deg to +90deg
  const angle = -90 + ratio * 180;

  return (
    <div className={`gicon ${level}`}>
      <svg className="gicon-svg" viewBox="0 0 64 44" aria-hidden="true">
        <path className="gicon-arc-bg" d="M12 34a20 20 0 0 1 40 0" />
        <path className="gicon-arc" d="M12 34a20 20 0 0 1 40 0" />
        <g className="gicon-needle" style={{ transform: `rotate(${angle}deg)` }}>
          <line className="gicon-needle-line" x1="32" y1="34" x2="48" y2="34" />
        </g>
        <circle className="gicon-center" cx="32" cy="34" r="2.2" />
      </svg>
    </div>
  );
}

// simple alert icons
function AlertIcon({ level }) {
  if (level === "crit") {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M8 8l8 8M16 8l-8 8" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
    );
  }
  if (level === "info") {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M12 10v6" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M12 7h.01" fill="none" stroke="currentColor" strokeWidth="3" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3l10 18H2L12 3z" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M12 9v5" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M12 17h.01" fill="none" stroke="currentColor" strokeWidth="3" />
    </svg>
  );
}

export default function Dashboard() {
  const [panel, setPanel] = useState("Panel A");
  const [camera, setCamera] = useState("Camera 1");
  const [reading, setReading] = useState("Voltage");

  // Dummy readings table
  const rows = useMemo(
    () => [
      { label: "Voltage Reading 1", unit: "V", values: [117.1, 117.2, 117.0, 117.1], max: 140 },
      { label: "Voltage Reading 2", unit: "V", values: [118.5, 118.0, 118.3, 118.1], max: 140 },
      { label: "Current Reading 1", unit: "A", values: [11.42, 11.01, 5.6, 13.17], max: 20 },
    ],
    []
  );

  // Trend chart: ONLY current/history
  const trendData = useMemo(() => {
    const pts = [];
    const base = reading === "Voltage" ? 117.2 : reading === "Current" ? 11.2 : 60.0;

    for (let i = -12; i <= 0; i++) {
      const wiggle =
        Math.sin((i + 12) / 2) * (reading === "Voltage" ? 0.35 : reading === "Current" ? 1.1 : 0.4);
      const noise =
        Math.cos((i + 12) / 3) * (reading === "Voltage" ? 0.12 : reading === "Current" ? 0.25 : 0.15);
      const v = base + wiggle + noise;

      pts.push({
        t: i === 0 ? "Now" : `${i}h`,
        value: Number(v.toFixed(2)),
      });
    }
    return pts;
  }, [reading]);

  const alerts = useMemo(
    () => [
      { time: "Today 2:10 PM", text: "High Bus Current: 14.8A", count: 1, level: "warn" },
      { time: "Yesterday 4:45 PM", text: "High Bus Current: 14.6A", count: 1, level: "warn" },
      { time: "Apr 25, 1:30 PM", text: "High Bus Current: 15.8A", count: 1, level: "crit" },
      { time: "Apr 23, 8:35 AM", text: "Bus Frequency Normal", count: 1, level: "info" },
    ],
    []
  );

  const gaugeLevel = (rowLabel, v, max) => {
    const pct = v / max;
    if (rowLabel.toLowerCase().includes("current")) {
      if (pct > 0.95) return "crit";
      if (pct > 0.8) return "warn";
      return "ok";
    }
    if (pct > 0.9) return "warn";
    return "ok";
  };

  return (
    <div className="pg">
      <div className="dashboard-header">
        <h1 className="dashboard-title">PowerGuard</h1>
      </div>

      {/* TOP ROW */}
      <div className="pg-top">
        {/* READINGS CARD */}
        <section className="pg-card pg-readings">
          <div className="pg-card-head">
            <div className="pg-card-title">Readings</div>
            <div className="pg-card-control">
              <SelectBox
                label="Panel Selection"
                value={panel}
                onChange={setPanel}
                options={["Panel A", "Panel B", "Panel C"]}
                full
              />
            </div>
          </div>

          <div className="pg-readings-scroll">
            <div className="pg-readings-head">
              <div className="pg-col-reading">Reading</div>
              <div className="pg-col-unit">Unit</div>
              <div className="pg-col-head">Unit 1</div>
              <div className="pg-col-head">Unit 2</div>
              <div className="pg-col-head">Unit 3</div>
              <div className="pg-col-head">Unit 4</div>
            </div>

            {rows.map((r) => (
              <div className="pg-readings-row" key={r.label}>
                <div className="pg-row-label">{r.label}</div>
                <div className="pg-row-unit">{r.unit}</div>

                {r.values.map((v, idx) => (
                  <div className="pg-cell" key={idx}>
                    <GaugeIcon value={v} max={r.max} level={gaugeLevel(r.label, v, r.max)} />
                    <div className="pg-val">{v}</div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>

        {/* CAMERA CARD */}
        <section className="pg-card pg-camera">
          <div className="pg-card-head pg-camera-head">
            <div className="pg-card-title">Camera View</div>
            <div className="pg-card-control">
              <SelectBox
                label="Camera Selection"
                value={camera}
                onChange={setCamera}
                options={["Camera 1", "Camera 2", "Camera 3"]}
                full
              />
            </div>
          </div>

          <div className="pg-camera-inner">
            <div className="pg-camera-placeholder">
              {/* Tag stays on top */}
              <div className="pg-camera-tag">{camera}</div>

              {/* Feed wrapper (fake feed now + overlay on top) */}
              <div className="pg-camera-feedWrap">
                <div className="pg-camera-fake" />
                <div
                  className="pg-camera-overlay"
                  style={{ backgroundImage: `url("${OVERLAY_SRC}")` }}
                />
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* BOTTOM ROW */}
      <div className="pg-bottom">
        {/* TREND */}
        <section className="pg-card pg-trend">
          <div className="pg-card-head">
            <div className="pg-card-title">Voltage, Current &amp; Frequency Trend</div>
            <div className="pg-card-control">
              <SelectBox
                label="Reading Selection"
                value={reading}
                onChange={setReading}
                options={["Voltage", "Current", "Frequency"]}
                full
              />
            </div>
          </div>

          <div className="pg-chart">
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="t" />
                <YAxis domain={["auto", "auto"]} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="value" name={reading} strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* ALERTS */}
        <section className="pg-card pg-alerts">
          <div className="pg-section-title">ALERTS</div>

          <div className="pg-alerts-list">
            {alerts.map((a, idx) => (
              <div key={idx} className={`pg-alert ${a.level}`}>
                <div className="pg-alert-bar" />
                <div className="pg-alert-icon">
                  <AlertIcon level={a.level} />
                </div>
                <div className="pg-alert-meta">
                  <div className="pg-alert-time">{a.time}</div>
                  <div className="pg-alert-text">{a.text}</div>
                </div>
                <div className="pg-alert-count">{a.count}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
