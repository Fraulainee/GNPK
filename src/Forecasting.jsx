import React, { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import { Sparkles } from "lucide-react";

export default function Forecasting() {
  const [panel, setPanel] = useState("Panel A");

  // Dummy readings (frequency examples)
  const readings = useMemo(
    () => [
      { id: "Reading 1", metric: "Frequency (Hz)" },
      { id: "Reading 2", metric: "Frequency (Hz)" },
      { id: "Reading 3", metric: "Frequency (Hz)" },
    ],
    []
  );

  return (
    <div className="fc">
      <div className="fc-head">
        <div>
          <h1 className="fc-title">Forecasting</h1>
          <p className="fc-subtitle">1-day and 1-week forecast per reading</p>
        </div>

        <div className="fc-select">
          <label>Panel/Feeder Selection</label>
          <select value={panel} onChange={(e) => setPanel(e.target.value)}>
            <option>Panel A</option>
            <option>Panel B</option>
            <option>Panel C</option>
            <option>Feeder 1</option>
            <option>Feeder 2</option>
          </select>
        </div>
      </div>

      <div className="fc-grid">
        {readings.map((r, idx) => (
          <ForecastCard
            key={r.id}
            title={r.id}
            metric={r.metric}
            seed={idx + 1}
          />
        ))}
      </div>
    </div>
  );
}

function ForecastCard({ title, metric, seed }) {
  const dayData = useMemo(() => makeCombinedForecast(seed, 28, 24, "F"), [seed]);      // 1-day forecast points
  const weekData = useMemo(() => makeCombinedForecast(seed + 10, 168, 168, "F"), [seed]); // 168 history + 168 forecast (7 days hourly)
  
  return (
    <section className="fc-card">
      <div className="fc-card-head">
        <div>
          <div className="fc-card-title">{title}</div>
          <div className="fc-card-meta">{metric}</div>
        </div>
      </div>

      {/* 1-Day (one graph) */}
      <div className="fc-chart-block">
        <div className="fc-block-title">1-Day Forecast (History + Forecast)</div>
        <div className="fc-chart">
          <ResponsiveContainer width="100%" height={190}>
            <LineChart data={dayData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="t" />
              <YAxis domain={["auto", "auto"]} />
              <Tooltip />
              <Legend content={<LegendHistoryFirst />} />
              <Line
                type="monotone"
                dataKey="history"
                name="History"
                stroke="#2563eb"
                strokeWidth={2}
                dot={false}
                />

                <Line
                type="monotone"
                dataKey="forecast"
                name="Forecast"
                stroke="#f59e0b"
                strokeWidth={2}
                strokeDasharray="6 6"
                dot={false}
                />

            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 1-Week (one graph, only 7 forecast points so it looks squeezed) */}
      <div className="fc-chart-block">
        <div className="fc-block-title">1-Week Forecast (History + 7-Day)</div>
        <div className="fc-chart">
          <ResponsiveContainer width="100%" height={190}>
            <LineChart data={weekData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="t" />
              <YAxis domain={["auto", "auto"]} />
              <Tooltip />
              <Legend content={<LegendHistoryFirst />} />
              <Line
                type="monotone"
                dataKey="history"
                stroke="#2563eb"
                strokeWidth={2}
                dot={false}
                name="History"
              />
              <Line
                type="monotone"
                dataKey="forecast"
                stroke="#22c55e"
                strokeWidth={2}
                dot={false} /* dots look nice for 7 days */
                strokeDasharray="6 6"
                name="7-Day Forecast"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}


function makeCombinedForecast(seed = 1, historyN = 72, forecastN = 24) {
  const data = [];
  const base = 60 + (seed % 3) * 0.3;

  let last = base;

  // HISTORY
  for (let i = 0; i < historyN; i++) {
    const wave = Math.sin((i / 6) * Math.PI) * 0.15;
    const noise = pseudo(seed, i) * 0.08;
    last = base + wave + noise;

    const hoursAgo = historyN - i;
    data.push({
      t: `-${hoursAgo}h`,
      history: round2(last),
      forecast: null,
    });
  }

  // ✅ BRIDGE POINT (same x label as 0h boundary)
  // This single point “connects” history to forecast visually.
  data.push({
    t: "0h",
    history: round2(last),
    forecast: round2(last),
  });

  // FORECAST
  for (let j = 0; j < forecastN; j++) {
    const i = historyN + j;
    const wave = Math.sin((i / 6) * Math.PI) * 0.12;
    const drift = j * 0.002;
    const noise = pseudo(seed + 99, i) * 0.05;

    const v = last + wave + drift + noise;

    data.push({
      t: `+${j + 1}h`,
      history: null,
      forecast: round2(v),
    });
  }

  return data;
}



// deterministic tiny pseudo noise (-0.5..0.5)
function pseudo(seed, i) {
  const x = Math.sin(seed * 999 + i * 77) * 10000;
  return (x - Math.floor(x)) - 0.5;
}

function round2(v) {
  return Math.round(v * 100) / 100;
}

const LegendHistoryFirst = ({ payload }) => {
  if (!payload) return null;

  // Order by dataKey
  const order = ["history", "forecast"];
  const sorted = [...payload].sort(
    (a, b) => order.indexOf(a.dataKey) - order.indexOf(b.dataKey)
  );

  return (
    <div style={{ display: "flex", gap: 14, fontWeight: 900, fontSize: 14 }}>
      {sorted.map((entry) => (
        <div key={entry.dataKey} style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span
            style={{
              width: 14,
              height: 3,
              background: entry.color,
              display: "inline-block",
              borderRadius: 999,
              border:
                entry.dataKey === "forecast" ? `2px dashed ${entry.color}` : "none",
            }}
          />
          <span>{entry.value}</span>
        </div>
      ))}
    </div>
  );
};

