import React from "react";
import { Video, Ruler, ArrowUp, ArrowDown, Minus } from "lucide-react";
import { fmtLevel as fmt, levelOf, SENSOR_ELEV, SAMPLE_MIN } from "./waterData";
import { useResults, useLiveReading, dayStart, timeLabel, HOUR_MS } from "./liveFeed";

// Water level = sensor face elevation − measured air gap.

// Scale for the little gauge: −0.5 … +1.5 m
const GAUGE_TICKS = [1.5, 1.0, 0.5, 0.0, -0.5];
const pct = (v) => Math.min(100, Math.max(0, ((1.65 - v) / 2.3) * 100));
const show = (v) => (v == null ? "–" : fmt(v));

function Field({ label, value, className = "" }) {
  return (
    <div className={`lvx-field ${className}`}>
      <div className="lvx-field-label">{label}</div>
      <div className="lvx-field-value">{value}</div>
    </div>
  );
}

export default function LiveView() {
  const { week, last } = useResults();
  const live = useLiveReading();
  const level = live.cm == null ? null : levelOf(live.cm);
  const airGap = live.cm == null ? "–" : (live.cm / 100).toFixed(2);
  // Compare the newest average with the one from an hour before it
  const earlier = last && week.find((r) => r.ts >= last.ts - HOUR_MS);
  const hourChange = last ? last.v - earlier.v : 0;
  const ChangeIcon = hourChange > 0.005 ? ArrowUp : hourChange < -0.005 ? ArrowDown : Minus;
  const today = week.filter((r) => r.ts > dayStart(live.now)).length;

  return (
    <div className="pg db lvx">
      <div className="db-head">
        <div>
          <div className="lvx-title">
            <h1 className="dashboard-title">Live</h1>
            <span className="lvx-rec" role="status" aria-label="Live view">
              <i aria-hidden="true" /> LIVE
            </span>
          </div>
          <p className="db-sub m-hide">Newest sensor reading and logger status.</p>
        </div>
        <span className="db-datum m-hide">STATION SNAPSHOT</span>
      </div>

      <div className="lvx-row">
        {/* Bay reading */}
        <section className="db-card">
          <div className="lvx-card-top">
            <span className="db-tag m-hide">S01</span>
            <span className="lvx-status">{live.stale ? "No signal" : "Live"}</span>
          </div>
          <div className="db-card-title lvx-h">Iligan Bay</div>
          <div className="db-card-sub m-hide">Seaside reference near the intake area</div>

          <div className="lvx-hero">
            <div>
              <div className="lvx-hero-label">LIVE READING</div>
              <div className="lvx-hero-line">
                <div className="lvx-hero-value">{show(level)}</div>
                <div className="lvx-hero-unit">m<span className="m-hide"> MLLW</span><span className="m-only"> water level</span></div>
              </div>
              <div className="lvx-hero-note"><ChangeIcon size={12} /> 5-min average {show(last?.v)} m · {Math.abs(hourChange).toFixed(2)} m change in an hour</div>
            </div>
            <div className="lvx-gauge" aria-hidden="true">
              {level != null && <><div className="lvx-gauge-fill" style={{ top: `${pct(level)}%` }} />
              <div className="lvx-gauge-line" style={{ top: `${pct(level)}%` }} /></>}
              {GAUGE_TICKS.map((t) => (
                <span key={t} className="lvx-gauge-tick" style={{ top: `${pct(t)}%` }}>
                  {t.toFixed(1)}
                </span>
              ))}
            </div>
          </div>

          <div className="lvx-fields">
            <Field className="m-hide" label="MEASURED AIR GAP" value={`${airGap} m`} />
            <Field className="m-hide" label="SENSOR FACE ELEVATION" value={`+${SENSOR_ELEV.toFixed(2)} m MLLW`} />
            <Field className="m-hide" label="SENSOR" value="URM12 · RS-485" />
            <Field label="READING TIME" value={live.ts ? `${timeLabel(live.ts)} PHT` : "–"} />
          </div>
        </section>

        {/* Logger */}
        <section className="db-card m-hide">
          <div className="lvx-card-top">
            <span className="db-tag m-hide">S01</span>
            <span className="lvx-status">{live.stale ? "Waiting" : "Logging"}</span>
          </div>
          <div className="db-card-title lvx-h">Bay logger</div>
          <div className="db-card-sub">Dedicated data recorder for Iligan Bay</div>

          <div className="lvx-hero lvx-hero-logger">
            <div>
              <div className="lvx-hero-label">RESULT INTERVAL</div>
              <div className="lvx-hero-value">{SAMPLE_MIN}</div>
              <div className="lvx-hero-unit">minutes</div>
              <div className="lvx-hero-note">{live.collected} readings so far for the next one</div>
            </div>
            <div className="lvx-count">
              <b>{today}</b>
              <span>averages today</span>
            </div>
          </div>

          <div className="lvx-fields">
            <Field label="TIME ZONE" value="PHT (UTC+8)" />
            <Field label="STATION ID" value="S01" />
            <Field label="RECEIVER" value={live.connected ? "Connected" : "Not connected"} />
            <Field label="READING STATUS" value={live.stale ? "No signal" : live.cm == null ? "Sensor not answering" : "Valid"} />
          </div>
        </section>
      </div>

      <div className="lvx-row lvx-row-b">
        <section className="db-card lvx-calc m-hide">
          <span className="db-stat-icon"><Ruler size={16} /></span>
          <div className="lvx-calc-text">
            <div className="db-card-title">Water level calculation</div>
            <div className="db-card-sub">Surveyed sensor elevation minus measured air gap</div>
            <div className="lvx-calc-eq">+{SENSOR_ELEV.toFixed(2)} m − {airGap} m</div>
          </div>
          <div className="lvx-calc-result">
            <b>{show(level)} m</b>
            <span>Water level relative to MLLW</span>
          </div>
        </section>

        <section className="db-card lvx-cam">
          <div>
            <div className="db-card-title">Camera view</div>
            <div className="db-card-sub m-hide">Station camera input</div>
            <span className="lvx-await">● Awaiting feed</span>
          </div>
          <div className="lvx-cam-box"><Video size={20} /></div>
        </section>
      </div>
    </div>
  );
}
