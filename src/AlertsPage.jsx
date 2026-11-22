import React, { useMemo, useState } from "react";
import { AlertTriangle, Search } from "lucide-react";

export default function AlertsPage() {
  // dummy alert data
  const alerts = useMemo(
    () => [
      { date: "1/13/2026", time: "12:00:00", desc: "Under voltage", param: "Voltage", panel: "Panel A", level: "warn" },
      { date: "1/13/2026", time: "13:00:00", desc: "Under voltage", param: "Voltage", panel: "Panel A", level: "warn" },
      { date: "1/13/2026", time: "14:00:00", desc: "Under voltage", param: "Voltage", panel: "Panel A", level: "warn" },
      { date: "1/13/2026", time: "15:00:00", desc: "Under voltage", param: "Voltage", panel: "Panel A", level: "warn" },
      { date: "1/14/2026", time: "09:10:11", desc: "High bus current", param: "Current", panel: "Panel B", level: "crit" },
      { date: "1/14/2026", time: "10:22:45", desc: "Frequency deviation", param: "Frequency", panel: "Panel C", level: "info" },
    ],
    []
  );

  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("All");

  const filtered = useMemo(() => {
    return alerts.filter((a) => {
      const hay = `${a.date} ${a.time} ${a.desc} ${a.param} ${a.panel}`.toLowerCase();
      const okQuery = hay.includes(query.toLowerCase());
      const okLevel = level === "All" ? true : a.level === level;
      return okQuery && okLevel;
    });
  }, [alerts, query, level]);

  return (
    <div className="ap">
      <div className="ap-head">
        <div>
          <h1 className="ap-title">Alerts</h1>
          <p className="ap-subtitle">Event logs for system parameters and panels/feeders</p>
        </div>

        <div className="ap-tools">
          <div className="ap-search">
            <Search size={16} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search alerts..."
            />
          </div>

          <select className="ap-select" value={level} onChange={(e) => setLevel(e.target.value)}>
            <option value="All">All</option>
            <option value="crit">Critical</option>
            <option value="warn">Warning</option>
            <option value="info">Info</option>
          </select>
        </div>
      </div>

      <div className="ap-card">
        <div className="ap-card-head">
          <div className="ap-icon">
            <AlertTriangle size={22} />
          </div>
          <div className="ap-card-title">Alert Records</div>
          <div className="ap-count">{filtered.length}</div>
        </div>

        <div className="ap-table-wrap">
          <table className="ap-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Time</th>
                <th>Description</th>
                <th>Parameter</th>
                <th>Panel/Feeder</th>
                <th className="ap-th-center">Level</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a, idx) => (
                <tr key={idx}>
                  <td>{a.date}</td>
                  <td>{a.time}</td>
                  <td className="ap-strong">{a.desc}</td>
                  <td>{a.param}</td>
                  <td>{a.panel}</td>
                  <td className="ap-td-center">
                    <span className={`ap-badge ${a.level}`}>
                      {a.level === "crit" ? "CRITICAL" : a.level === "warn" ? "WARNING" : "INFO"}
                    </span>
                  </td>
                </tr>
              ))}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="ap-empty">
                    No alerts found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}