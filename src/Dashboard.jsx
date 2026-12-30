import React from "react";
import PlanView from "./PlanView";
import LevelChart from "./LevelChart";
import { Waves, ArrowDownToLine, Clock, CheckCircle2, Bell } from "lucide-react";
import { fmtLevel as fmt, alertEpisodes } from "./waterData";
import { useResults, useLiveReading, lastHours, timeLabel, dayLabel } from "./liveFeed";

function Stat({ label, value, unit, note, icon, className = "" }) {
  return (
    <div className={`db-stat ${className}`}>
      <div className="db-stat-top">
        <span className="db-stat-label">{label}</span>
        <span className="db-stat-icon">{icon}</span>
      </div>
      <div className="db-stat-value">
        {value}
        {unit && <span className="db-stat-unit"> {unit === "m MLLW" ? <>m<span className="m-hide"> MLLW</span></> : unit}</span>}
      </div>
      <div className="db-stat-note">{note}</div>
    </div>
  );
}

export default function Dashboard() {
  const { week, last, latest } = useResults();
  const { stale } = useLiveReading();
  const half = lastHours(week, 12);
  const low = half.reduce((a, b) => (b.v < a.v ? b : a));
  const alert = alertEpisodes(lastHours(week, 24)).at(-1);

  return (
    <div className="pg db dash-page">
      <div className="db-head">
        <div>
          <h1 className="dashboard-title">Dashboard</h1>
          <p className="db-sub m-hide">Bay level as 5-minute averages, and station status.</p>
        </div>
        <span className="db-datum m-hide">DATUM · MLLW</span>
      </div>

      <div className="db-stats">
        <Stat className="m-wide" label="Iligan Bay" value={fmt(last.v)} unit="m MLLW" note={`5-min average · ${dayLabel(latest)} ${timeLabel(latest)}`} icon={<Waves size={16} />} />
        <Stat className="m-wide" label="Lowest bay level" value={fmt(low.v)} unit="m MLLW" note={`Last 12 h · at ${timeLabel(low.ts)}`} icon={<ArrowDownToLine size={16} />} />
        <Stat className="m-hide" label="Latest average" value={timeLabel(latest)} unit="PHT" note={`Average of ${last.n} readings`} icon={<Clock size={16} />} />
        <Stat className="m-hide" label="Station status" value={stale ? "0 / 1" : "1 / 1"} note={stale ? "No recent message" : "Bay station reporting"} icon={<CheckCircle2 size={16} />} />
      </div>

      <div className="db-row">
        <section className="db-card db-chart-card">
          <div className="db-card-head">
            <div>
              <div className="db-card-title">Water level, last 12 hours</div>
              <div className="db-card-sub m-hide">5-minute averages in metres relative to MLLW</div>
            </div>
            <span className="db-chip m-hide">LAST 12 H</span>
          </div>
          <div className="db-chart">
            <LevelChart data={half} stepHours={2} id="dbFill" />
          </div>
          <div className="db-legend m-hide">
            <span><i className="db-lg-line" /> Iligan Bay</span>
            <span><i className="db-lg-dash" /> MLLW zero</span>
          </div>
        </section>

        <section className="db-card db-station">
          <div className="db-card-title">Station context</div>
          <div className="db-card-sub m-hide">GNPK general plant layout</div>
          <div className="db-map">
            <span className="db-map-label">ILIGAN BAY</span>
            <PlanView />
            <span className="db-map-plan">PLAN VIEW</span>
          </div>
          <div className="db-kv"><span><b className="db-tag">S01</b> Iligan Bay</span><b className="db-pos">{fmt(last.v)} m</b></div>
          <div className="db-kv m-hide"><span>Result interval</span><b className="db-pos">5 min</b></div>
        </section>
      </div>

      <div className="db-row db-row-b">
        <section className="db-card">
          <div className="db-card-title">Recent alert</div>
          <div className="db-card-sub m-hide">Latest event in the past 24 hours</div>
          {alert ? (
            <div className="db-alert">
              <span className="db-alert-icon"><Bell size={16} /></span>
              <div>
                <div className="db-alert-title">{alert.kind === "low" ? "Low" : "High"} bay level</div>
                <div className="db-alert-sub">
                  {dayLabel(alert.start.ts)} {timeLabel(alert.start.ts)}–{alert.end ? timeLabel(alert.end.ts) : "now"} ·{" "}
                  {alert.kind === "low" ? "Lowest" : "Highest"} {fmt(alert.extreme.v)} m<span className="m-hide"> MLLW</span>
                </div>
              </div>
              <span className={alert.end ? "db-resolved" : "db-resolved db-active"}>{alert.end ? "Resolved" : "Active"}</span>
            </div>
          ) : (
            <div className="db-empty">No alerts in the past 24 hours.</div>
          )}
        </section>

        <section className="db-card m-hide">
          <div className="db-card-title">Reference elevations</div>
          <div className="db-kv db-kv-lg"><span>MLLW datum</span><b>0.000 m</b></div>
          <div className="db-kv db-kv-lg"><span>Mean seawater level</span><b>+0.640 m</b></div>
          <div className="db-card-sub">GNPK intake tower section drawing</div>
        </section>
      </div>
    </div>
  );
}
