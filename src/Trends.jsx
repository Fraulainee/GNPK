import React, { useMemo, useState } from "react";
import { Waves, CalendarDays, ChevronDown } from "lucide-react";
import LevelChart from "./LevelChart";
import { fmtLevel } from "./waterData";
import {
  useResults, lastHours, hourlyMeans, dayLabel, timeLabel,
} from "./liveFeed";

const RANGES = [
  { hours: 6, label: "Last 6 hours", tick: 1 },
  { hours: 12, label: "Last 12 hours", tick: 2 },
  { hours: 24, label: "Last 24 hours", tick: 4 },
  { hours: 167, label: "Last 7 days", tick: 24 },
  { hours: 720, label: "Last 30 days", tick: 120 },
];

export default function Trends() {
  const { week, all } = useResults();
  const [hours, setHours] = useState(12);
  const range = RANGES.find((r) => r.hours === hours);
  const month = hours === 720;
  const data = useMemo(() => lastHours(month ? all : week, hours), [month, all, week, hours]);
  const chartData = useMemo(() => (month ? hourlyMeans(data) : data), [month, data]);
  const vals = data.map((d) => d.v);
  const lowest = Math.min(...vals);
  const highest = Math.max(...vals);
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  const first = data[0].ts;
  const end = data[data.length - 1].ts;

  return (
    <div className="pg db trx-page">
      <div className="db-head">
        <div>
          <h1 className="dashboard-title">Trends</h1>
          <p className="db-sub m-hide">Review Iligan Bay 5-minute averages for the selected time range.</p>
        </div>
        <span className="db-datum m-hide">DATUM · MLLW</span>
      </div>

      <div className="trx-bar">
        <div className="trx-bar-left">
          <span className="trx-view m-hide">View</span>
          <label className="trx-select m-hide">
            <Waves size={14} />
            <select aria-label="Station"><option>Iligan Bay</option></select>
            <ChevronDown size={14} />
          </label>
          <label className="trx-select">
            <CalendarDays size={14} />
            <select aria-label="Time range" value={hours} onChange={(e) => setHours(+e.target.value)}>
              {RANGES.map((r) => <option key={r.hours} value={r.hours}>{r.label}</option>)}
            </select>
            <ChevronDown size={14} />
          </label>
        </div>
        <span className="trx-interval m-hide">
          {dayLabel(first)} {timeLabel(first)} – {dayLabel(end)} {timeLabel(end)} PHT
        </span>
      </div>

      <section className="db-card trx-chart-card">
        <div className="db-card-head">
          <div>
            <div className="db-card-title">Water level history</div>
            <div className="db-card-sub m-hide">Iligan Bay water surface · {month ? "hourly" : "5-minute"} averages · m MLLW</div>
          </div>
          <div className="db-legend trx-legend m-hide">
            <span><i className="db-lg-line" /> Iligan Bay</span>
            <span><i className="db-lg-dash" /> MLLW zero</span>
          </div>
        </div>

        <div className="trx-chart">
          <LevelChart data={chartData} stepHours={range.tick} id="trFill" name={month ? "Hourly average" : "5-min average"} />
        </div>

        <div className="trx-foot m-hide">
          <span>{data.length.toLocaleString()} five-minute averages</span>
          <span>Timestamp (PHT)</span>
        </div>
      </section>

      <div className="trx-stats">
        <div className="db-card trx-stat"><div className="trx-stat-label"><i /> <span>Lowest<span className="m-hide"> level</span></span></div><div className="trx-stat-line"><div className="trx-stat-value">{fmtLevel(lowest)}</div><div className="db-card-sub">m<span className="m-hide"> MLLW</span></div></div></div>
        <div className="db-card trx-stat"><div className="trx-stat-label"><i /> <span><span className="m-hide">Mean level</span><span className="m-only">Average</span></span></div><div className="trx-stat-line"><div className="trx-stat-value">{fmtLevel(mean)}</div><div className="db-card-sub">m<span className="m-hide"> MLLW</span></div></div></div>
        <div className="db-card trx-stat"><div className="trx-stat-label"><i /> <span>Highest<span className="m-hide"> level</span></span></div><div className="trx-stat-line"><div className="trx-stat-value">{fmtLevel(highest)}</div><div className="db-card-sub">m<span className="m-hide"> MLLW</span></div></div></div>
      </div>
    </div>
  );
}
