import React, { useState } from "react";
import { Bell, Check, SlidersHorizontal, AlertTriangle } from "lucide-react";
import { fmtLevel, LOW_LIMIT, HIGH_LIMIT, alertEpisodes } from "./waterData";
import { useResults, lastHours, timeLabel, dayLabel } from "./liveFeed";

const FILTERS = ["All transitions", "Triggered", "Resolved"];

const duration = (ms) => {
  const min = Math.round(ms / 60000);
  return `${Math.floor(min / 60)} h ${min % 60} min`;
};

export default function AlertsPage() {
  const { week, latest } = useResults();
  const [filter, setFilter] = useState(FILTERS[0]);
  // Look back a week to find each episode's true start, then show the last 24 hours
  const since = lastHours(week, 24)[0].ts;
  const episodes = alertEpisodes(week).filter((e) => !e.end || e.end.ts >= since);
  const events = episodes
    .flatMap((e) => {
      const side = e.kind === "low" ? "low" : "high";
      const out = [{ r: e.start, state: "Triggered", text: `Bay level ${side === "low" ? "fell below the low" : "rose above the high"} limit` }];
      if (e.end) out.push({ r: e.end, state: "Resolved", text: "Bay level returned within range" });
      return out;
    })
    .filter((e) => e.r.ts >= since)
    .sort((a, b) => b.r.ts - a.r.ts);
  const rows = events.filter((e) => filter === FILTERS[0] || e.state === filter);
  const active = episodes.filter((e) => !e.end).length;
  const resolved = events.filter((e) => e.state === "Resolved").length;
  const ep = episodes.at(-1);

  return (
    <div className="pg db alx-page">
      <div className="db-head">
        <div>
          <h1 className="dashboard-title">Alerts</h1>
          <p className="db-sub m-hide">Review bay level events and the limits used in this example.</p>
        </div>
        <span className="db-datum m-hide">SAMPLE RULES</span>
      </div>

      <div className="alx-stats">
        <div className="db-stat">
          <div className="db-stat-top"><span className="db-stat-label">Active events</span><span className="db-stat-icon"><Bell size={16} /></span></div>
          <div className="db-stat-value">{active}</div>
          <div className="db-stat-note m-hide">At the latest average</div>
        </div>
        <div className="db-stat">
          <div className="db-stat-top"><span className="db-stat-label">Resolved events</span><span className="db-stat-icon"><Check size={16} /></span></div>
          <div className="db-stat-value">{resolved}</div>
          <div className="db-stat-note m-hide">In the past 24 hours</div>
        </div>
        <div className="db-stat m-hide">
          <div className="db-stat-top"><span className="db-stat-label">Level rules</span><span className="db-stat-icon"><SlidersHorizontal size={16} /></span></div>
          <div className="db-stat-value">2</div>
          <div className="db-stat-note m-hide">One low and one high limit</div>
        </div>
      </div>

      <div className="db-row alx-row">
        <section className="db-card">
          <div className="db-card-head">
            <div>
              <div className="db-card-title">Event log</div>
              <div className="db-card-sub">Past 24 hours<span className="m-hide"> · to {timeLabel(latest)} PHT</span></div>
            </div>
            <label className="trx-select m-hide">
              <select aria-label="Filter events" value={filter} onChange={(e) => setFilter(e.target.value)}>
                {FILTERS.map((f) => <option key={f}>{f}</option>)}
              </select>
            </label>
          </div>

          <div className="alx-table">
            <div className="alx-tr alx-th">
              <span>TIME</span><span className="m-hide">STATION</span><span>EVENT</span><span>LEVEL (M MLLW)</span><span>STATE</span>
            </div>
            {rows.map((e) => (
              <div className="alx-tr" key={`${e.r.ts}-${e.state}`}>
                <b>{dayLabel(e.r.ts)} {timeLabel(e.r.ts)}</b>
                <span className="m-hide"><i className="db-tag">S01</i></span>
                <span>{e.text}</span>
                <b>{fmtLevel(e.r.v)}</b>
                <span className={`alx-state alx-${e.state.toLowerCase()}`}>{e.state}</span>
              </div>
            ))}
            {rows.length === 0 && <div className="alx-empty">No events to show.</div>}
          </div>

          {ep && (
            <div className="alx-detail m-hide">
              <div className="lvx-hero-label alx-dl">LATEST EVENT</div>
              <div className="db-card-title">S01 · {ep.kind === "low" ? "Low" : "High"} bay level</div>
              <div className="alx-timeline">
                <div className="alx-step"><i className="alx-dot alx-d1" /><b>{timeLabel(ep.start.ts)} PHT</b><span className="alx-cap alx-c1">Triggered</span><small>{ep.kind === "low" ? "Below the low limit" : "Above the high limit"}</small></div>
                <div className="alx-step"><i className="alx-dot alx-d2" /><b>{timeLabel(ep.extreme.ts)} PHT</b><span className="alx-cap alx-c2">{ep.kind === "low" ? "Lowest" : "Highest"} average</span><small>{fmtLevel(ep.extreme.v)} m MLLW</small></div>
                <div className="alx-step"><i className="alx-dot alx-d3" /><b>{ep.end ? `${timeLabel(ep.end.ts)} PHT` : "Ongoing"}</b><span className="alx-cap alx-c3">{ep.end ? "Resolved" : "Active"}</span><small>{ep.end ? "Back within range" : "Not yet back in range"}</small></div>
              </div>
              <div className="db-card-sub">
                {dayLabel(ep.start.ts)} · {ep.end ? "Duration" : "Active for"} {duration((ep.end?.ts ?? latest) - ep.start.ts)}
              </div>
            </div>
          )}
        </section>

        <section className="db-card">
          <div className="db-card-title"><span className="m-hide">Sample alert limits</span><span className="m-only">Alert limits (m)</span></div>
          <div className="db-card-sub m-hide">Illustrative setpoints in m MLLW</div>

          <div className="alx-box">
            <div className="alx-box-top m-hide"><span className="db-tag">S01</span> <b>Iligan Bay</b></div>
            <div className="alx-limits">
              <div><div className="lvx-field-label">LOW LIMIT</div><div className="alx-lim">{fmtLevel(LOW_LIMIT)}</div></div>
              <div><div className="lvx-field-label">HIGH LIMIT</div><div className="alx-lim">{fmtLevel(HIGH_LIMIT)}</div></div>
            </div>
          </div>

          <div className="alx-box m-hide">
            <div className="alx-box-top"><b>Low-level rule</b></div>
            <div className="alx-limits">
              <div><div className="lvx-field-label">TRIGGERS</div><div className="alx-rule">Below low limit</div></div>
              <div><div className="lvx-field-label">CLEARS</div><div className="alx-rule">Back in range</div></div>
            </div>
          </div>

          <div className="alx-note m-hide">
            <b><AlertTriangle size={14} /> Illustrative values</b>
            <span>GNPK confirms the operating limits.</span>
          </div>
        </section>
      </div>
    </div>
  );
}
