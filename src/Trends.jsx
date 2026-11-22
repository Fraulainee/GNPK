import React, { useMemo, useState } from "react";
import { Download } from "lucide-react";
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

// --- helpers (deterministic dummy data) ---
function hashSeed(str) {
  // simple deterministic hash -> number
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h || 1;
}

function makeSeries({ panel, unit, readingLabel, metric }) {
  const seed = hashSeed(`${panel}|${unit}|${readingLabel}|${metric}`);

  // Base values per metric (so it feels realistic)
  const base =
    metric === "Voltage" ? 117.2 :
    metric === "Current" ? 11.5 :
    metric === "Frequency" ? 60.0 :
    0;

  // Amplitude per metric (wiggle amount)
  const amp =
    metric === "Voltage" ? 0.55 :
    metric === "Current" ? 1.35 :
    metric === "Frequency" ? 0.35 :
    1;

  // Slight per-reading offset so Reading 1/2/3 don’t look identical
  const readingOffset =
    readingLabel === "Reading 1" ? 0.0 :
    readingLabel === "Reading 2" ? 0.2 :
    0.35;

  // Tiny per-seed offset so Panel/Unit changes shift curve slightly
  const seedOffset = ((seed % 1000) / 1000 - 0.5) * 0.25;

  const points = [];
  for (let i = -12; i <= 0; i++) {
    const t = i === 0 ? "Now" : `${i}h`;

    // Smooth wave + drift (no random flicker)
    const wave = Math.sin((i + 12) / 2.6 + (seed % 10) * 0.1) * amp;
    const drift = Math.cos((i + 12) / 6.0 + (seed % 7) * 0.15) * (amp * 0.35);

    let value = base + readingOffset + seedOffset + wave + drift;

    // Keep values in realistic ranges
    if (metric === "Voltage") value = Math.max(110, Math.min(125, value));
    if (metric === "Current") value = Math.max(0, Math.min(25, value));
    if (metric === "Frequency") value = Math.max(58, Math.min(62, value));

    points.push({ t, value: Number(value.toFixed(2)) });
  }
  return points;
}

function makeAllMetricsSeries({ panel, unit, readingLabel }) {
  // For "All Metrics" we return each metric series keyed by name
  const v = makeSeries({ panel, unit, readingLabel, metric: "Voltage" });
  const c = makeSeries({ panel, unit, readingLabel, metric: "Current" });
  const f = makeSeries({ panel, unit, readingLabel, metric: "Frequency" });

  // Merge into one array by time index
  return v.map((p, idx) => ({
    t: p.t,
    Voltage: v[idx].value,
    Current: c[idx].value,
    Frequency: f[idx].value,
  }));
}

export default function Trends() {
  const [panel, setPanel] = useState("Panel B");
  const [unit, setUnit] = useState("Unit 1");
  const [metric, setMetric] = useState("Voltage");

  const readings = useMemo(() => ["Reading 1", "Reading 2", "Reading 3"], []);

  const onDownload = () => {
    // dummy CSV based on current selection (Reading 1)
    const label = "Reading 1";
    const rows =
      metric === "All Metrics"
        ? makeAllMetricsSeries({ panel, unit, readingLabel: label })
        : makeSeries({ panel, unit, readingLabel: label, metric });

    const header =
      metric === "All Metrics"
        ? ["t", "Voltage", "Current", "Frequency"]
        : ["t", metric];

    const csvLines = [
      ["Panel", panel].join(","),
      ["Unit", unit].join(","),
      ["Readings", metric].join(","),
      ["Generated", new Date().toISOString()].join(","),
      "",
      header.join(","),
      ...rows.map((r) => {
        if (metric === "All Metrics") {
          return [r.t, r.Voltage, r.Current, r.Frequency].join(",");
        }
        return [r.t, r.value].join(",");
      }),
    ];

    const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = `trends_${panel}_${unit}_${metric}.csv`.replaceAll(" ", "_");
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="tr">
      {/* Header */}
      <div className="tr-head">
        <div>
          <h1 className="tr-title">Trends</h1>
          <p className="tr-subtitle">Historical trends per reading</p>
        </div>

        {/* Toolbar (kept) */}
        <div className="tr-toolbar">
          <ToolbarSelect
            label="Panel / Feeder"
            value={panel}
            onChange={setPanel}
            options={["Panel A", "Panel B", "Panel C", "Feeder 1", "Feeder 2", "All Panels"]}
          />

          <ToolbarSelect
            label="Unit"
            value={unit}
            onChange={setUnit}
            options={["Unit 1", "Unit 2", "Unit 3", "Unit 4", "All Units"]}
          />

          <ToolbarSelect
            label="Readings"
            value={metric}
            onChange={setMetric}
            options={["Voltage", "Current", "Frequency", "All Metrics"]}
          />

          <button className="tr-download" onClick={onDownload} title="Download report">
            <span>Download</span>
            <Download size={18} />
          </button>
        </div>
      </div>

      {/* Reading rows (kept) + now with real dummy charts */}
      <div className="tr-list">
        {readings.map((r) => (
          <TrendRow
            key={r}
            label={r}
            panel={panel}
            unit={unit}
            metric={metric}
          />
        ))}
      </div>
    </div>
  );
}

function ToolbarSelect({ label, value, onChange, options }) {
  return (
    <div className="tr-tselect">
      <label>{label}</label>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </div>
  );
}

function TrendRow({ label, panel, unit, metric }) {
  const data = useMemo(() => {
    if (metric === "All Metrics") {
      return makeAllMetricsSeries({ panel, unit, readingLabel: label });
    }
    return makeSeries({ panel, unit, readingLabel: label, metric });
  }, [panel, unit, label, metric]);

  // Y-axis formatting: keep it clean like your screenshot
  const yTick = (v) => {
    const num = Number(v);
    if (!Number.isFinite(num)) return v;
    return num.toFixed(1);
  };

  return (
    <section className="tr-row">
      <div className="tr-row-label">{label}</div>

      <div className="tr-chart-card">
        <div className="tr-chart-inner">
          <div className="tr-chart-title">Trend Graph</div>

          <div className="tr-chart-area">
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="t" />
                <YAxis tickFormatter={yTick} domain={["auto", "auto"]} />
                <Tooltip
                  labelFormatter={(l) => `Time: ${l}`}
                  formatter={(val, name) => [val, name]}
                />
                {metric === "All Metrics" ? (
                  <>
                    <Legend />
                    <Line type="monotone" dataKey="Voltage" dot={false} strokeWidth={2.2} />
                    <Line type="monotone" dataKey="Current" dot={false} strokeWidth={2.2} />
                    <Line type="monotone" dataKey="Frequency" dot={false} strokeWidth={2.2} />
                  </>
                ) : (
                  <Line
                    type="monotone"
                    dataKey="value"
                    name={metric}
                    dot={false}
                    strokeWidth={2.4}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
}
