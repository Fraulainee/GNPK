import React, { memo, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
} from "recharts";
import { Clock, ChevronDown, ArrowUp, ArrowDown, Minus, CheckCircle2, AlertTriangle } from "lucide-react";
import {
  fmtLevel, statusOf, LOW_LIMIT, HIGH_LIMIT, SENSOR_ELEV, SAMPLE_MIN, tideExtrema,
} from "./waterData";
import {
  useResults, useLiveReading, useCountdown, tideModel, dayStart, timeLabel, dayLabel,
  STEP_MS, DAY_MS, RAW_PER_AVG,
} from "./liveFeed";

/* ---------------------------------------------------------
   DUMMY DATA — Iligan Bay, S01. See liveFeed.js: a reading every
   5 seconds, averaged into one result every 5 minutes.
--------------------------------------------------------- */
const HIGH_M = HIGH_LIMIT;
const LOW_M = LOW_LIMIT;
const HOUR = 60 * 60 * 1000;

const STATUS_LABEL = { normal: "Normal", high: "High level", low: "Low level" };

const fmtCountdown = (ms) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

// Gauge scale −0.5 … +1.5 m
const GAUGE_TICKS = [1.5, 1.0, 0.5, 0.0, -0.5];
const pct = (v) => ((1.65 - v) / 2.3) * 100;

function Stat({ label, value, unit, note, className = "" }) {
  return (
    <div className={`db-stat ${className}`}>
      <div className="db-stat-label">{label}</div>
      <div className="db-stat-value">
        {value}
        {unit && <span className="db-stat-unit"> {unit === "m MLLW" ? <>m<span className="m-hide"> MLLW</span></> : unit}</span>}
      </div>
      <div className="db-stat-note">{note}</div>
    </div>
  );
}

// One week of readings, newest first, in a fixed-height scrolling table
const WeekSamples = memo(function WeekSamples({ week }) {
  const latest = week[week.length - 1].ts;
  const today = dayStart(latest);
  const [day, setDay] = useState("today"); // "today" | "all" | day start timestamp

  const days = [];
  for (let d = today; d >= dayStart(week[0].ts); d -= DAY_MS) days.push(d);

  const selected = day === "today" ? today : day;
  const shown = (day === "all" ? week : week.filter((r) => dayStart(r.ts) === selected))
    .slice()
    .reverse();
  const values = shown.map((r) => r.v);

  return (
    <section className="db-card wlx-week">
      <div className="db-card-head wlx-week-head">
        <div>
          <div className="db-card-title">5-minute averages</div>
          <div className="db-card-sub m-hide">{week.length.toLocaleString()} averages · last 7 days, each from 60 readings</div>
        </div>
        <label className="trx-select">
          <select
            aria-label="Day to show"
            value={day}
            onChange={(e) => setDay(isNaN(+e.target.value) ? e.target.value : +e.target.value)}
          >
            <option value="today">Today · {dayLabel(today)}</option>
            {days.slice(1).map((d) => <option key={d} value={d}>{dayLabel(d)}</option>)}
            <option value="all">All 7 days</option>
          </select>
          <ChevronDown size={14} />
        </label>
      </div>

      {values.length > 0 && (
        <div className="wlx-summary">
          <span className="m-hide"><b>{shown.length.toLocaleString()}</b> averages</span>
          <span>Lowest <b>{fmtLevel(Math.min(...values))} m</b></span>
          <span>Highest <b>{fmtLevel(Math.max(...values))} m</b></span>
        </div>
      )}

      <div className="wlx-scroll" tabIndex={0} role="region" aria-label="Water level readings">
        <div className="wlx-tr wlx-th"><span><span className="m-hide">DATE · </span>TIME<span className="m-hide"> (PHT)</span></span><span>LEVEL<span className="m-hide"> (M MLLW)</span></span><span className="m-invisible">STATUS</span></div>
        {shown.map((r) => {
          const st = statusOf(r.v);
          return (
            <div className={`wlx-tr ${r.ts === latest ? "wlx-new" : ""}`} key={r.ts}>
              <span>{dayLabel(r.ts)} · {timeLabel(r.ts)}</span>
              <b>{fmtLevel(r.v)}</b>
              <span className={`wlx-badge wlx-badge-${st}`}>{STATUS_LABEL[st]}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
});

// Countdown re-renders every second, so it lives in its own component
function TimerBar({ latest }) {
  const { msToNext, received } = useCountdown();
  return (
    <div className="trx-bar wlx-timer" role="timer" aria-live="off">
      <div className="trx-bar-left">
        <span className="wlx-t"><Clock size={14} /> Last average <b>{timeLabel(latest)} PHT</b></span>
        <span className="wlx-t">Next average in <b className="wlx-count">{fmtCountdown(msToNext)}</b></span>
      </div>
      <span className="wlx-live m-hide"><i /> Receiving · {received} new since opened</span>
    </div>
  );
}

// 5-second live value, with the current 5-minute average underneath
function LiveCard({ last }) {
  const live = useLiveReading();
  const Icon = live.delta > 0.001 ? ArrowUp : live.delta < -0.001 ? ArrowDown : Minus;
  return (
    <section className="db-card wlx-now">
      <div className="lvx-card-top m-hide">
        <span className="db-tag">S01</span>
        <span className="lvx-status">Live</span>
      </div>
      <div className="db-card-title">Live reading</div>
      <div className="lvx-hero wlx-hero">
        <div>
          <div className="lvx-hero-label m-hide">WATER SURFACE ELEVATION</div>
          <div className="lvx-hero-value">{fmtLevel(live.v)}</div>
          <div className="lvx-hero-unit">m<span className="m-hide"> MLLW</span></div>
          <div className="lvx-hero-note"><Icon size={14} /> Updates every 5 seconds</div>
        </div>
        <div className="lvx-gauge" aria-hidden="true">
          <div className="lvx-gauge-fill" style={{ top: `${pct(live.v)}%` }} />
          <div className="lvx-gauge-line" style={{ top: `${pct(live.v)}%` }} />
          {GAUGE_TICKS.map((t) => (
            <span key={t} className="lvx-gauge-tick" style={{ top: `${pct(t)}%` }}>{t.toFixed(1)}</span>
          ))}
        </div>
      </div>
      <div className="wlx-avg">
        <div className="wlx-avg-label">5-minute average · {timeLabel(last.ts)}</div>
        <div className="wlx-avg-value">{fmtLevel(last.v)} <span>m</span></div>
        <div className="wlx-avg-bar" role="progressbar" aria-label="Readings collected for the next average" aria-valuemin={0} aria-valuemax={RAW_PER_AVG} aria-valuenow={live.collected}>
          <i style={{ width: `${(live.collected / RAW_PER_AVG) * 100}%` }} />
        </div>
        <div className="wlx-avg-note">{live.collected} of {RAW_PER_AVG} readings for the next average</div>
      </div>
      <div className="db-kv m-hide"><span>Measured air gap (average)</span><b>{(SENSOR_ELEV - last.v).toFixed(2)} m</b></div>
      <div className="db-kv m-hide"><span>Sensor face elevation</span><b>+{SENSOR_ELEV.toFixed(2)} m MLLW</b></div>
      <div className="db-kv m-hide"><span>Result interval</span><b className="db-pos">{SAMPLE_MIN} min</b></div>
    </section>
  );
}

export default function WaterLevel() {
  const { latest, week, last } = useResults();
  const status = statusOf(last.v);

  // Chart: past 24 hours recorded, next 6 hours expected
  const { chartData, ticks } = useMemo(() => {
    const past = week.slice(-(DAY_MS / STEP_MS)).map((r) => ({ ts: r.ts, obs: r.v, pred: null }));
    past[past.length - 1].pred = past[past.length - 1].obs;
    const ahead = Array.from({ length: (6 * HOUR) / STEP_MS }, (_, i) => {
      const ts = latest + (i + 1) * STEP_MS;
      return { ts, obs: null, pred: +tideModel(ts).toFixed(3) };
    });
    const data = [...past, ...ahead];
    const t = [];
    for (let x = dayStart(data[0].ts); x <= data[data.length - 1].ts; x += 3 * HOUR) {
      if (x >= data[0].ts) t.push(x);
    }
    return { chartData: data, ticks: t };
  }, [week, latest]);

  const lastDay = week.slice(-(DAY_MS / STEP_MS));
  const hi = lastDay.reduce((a, b) => (b.v > a.v ? b : a));
  const lo = lastDay.reduce((a, b) => (b.v < a.v ? b : a));

  // High / low water for today's calendar day (smooth model, no sensor noise)
  const today = dayStart(latest);
  const extrema = useMemo(
    () =>
      tideExtrema(
        Array.from({ length: DAY_MS / STEP_MS }, (_, i) => {
          const ts = today + i * STEP_MS;
          return { ts, v: tideModel(ts) };
        })
      ),
    [today]
  );

  return (
    <div className="pg db wlx">
      <div className="db-head">
        <div>
          <h1 className="dashboard-title">Water Level Monitoring</h1>
          <p className="db-sub m-hide">Iligan Bay: a reading every 5 seconds, averaged every 5 minutes.</p>
        </div>
        <span className="db-datum m-hide">DATUM · MLLW</span>
      </div>

      <TimerBar latest={latest} />

      <div className={`wlx-banner wlx-banner-${status}`} role={status === "normal" ? "status" : "alert"}>
        {status === "normal" ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />}
        <div>
          {status === "normal" && <><b>Bay level normal.</b><span className="m-hide"> {fmtLevel(last.v)} m MLLW is within the {fmtLevel(LOW_M)} to {fmtLevel(HIGH_M)} m limits.</span></>}
          {status === "high" && <><b>High bay level.</b><span className="m-hide"> {fmtLevel(last.v)} m MLLW is at or above the {fmtLevel(HIGH_M)} m limit.</span></>}
          {status === "low" && <><b>Low bay level.</b><span className="m-hide"> {fmtLevel(last.v)} m MLLW is at or below the {fmtLevel(LOW_M)} m limit.</span></>}
        </div>
      </div>

      <div className="db-stats">
        <Stat className="m-hide" label="5-minute average" value={fmtLevel(last.v)} unit="m MLLW" note={`S01 · ${timeLabel(latest)} PHT`} />
        <Stat className="m-wide" label={<>Lowest<span className="m-hide">, last 24 h</span></>} value={fmtLevel(lo.v)} unit="m MLLW" note={`${dayLabel(lo.ts)} at ${timeLabel(lo.ts)} PHT`} />
        <Stat className="m-wide" label={<>Highest<span className="m-hide">, last 24 h</span></>} value={fmtLevel(hi.v)} unit="m MLLW" note={`${dayLabel(hi.ts)} at ${timeLabel(hi.ts)} PHT`} />
        <Stat className="m-hide" label="Readings stored" value={week.length.toLocaleString()} note="7 days of 5-minute averages" />
      </div>

      <div className="db-row wlx-top">
        <section className="db-card wlx-chart">
          <div className="db-card-head">
            <div>
              <div className="db-card-title"><span className="m-hide">Last 24 hours and next 6 hours</span><span className="m-only">Water level today</span></div>
              <div className="db-card-sub m-hide">Elevation in metres relative to MLLW, with alert limits</div>
            </div>
            <span className={`wlx-badge m-hide wlx-badge-${status}`}>{STATUS_LABEL[status]}</span>
          </div>
          <div className="db-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 14, left: -8, bottom: 0 }}>
                <defs>
                  <linearGradient id="wlFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0f766e" stopOpacity=".22" />
                    <stop offset="100%" stopColor="#0f766e" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#e3ece8" />
                <XAxis dataKey="ts" type="number" domain={["dataMin", "dataMax"]} ticks={ticks} tickFormatter={timeLabel} tick={{ fontSize: 13, fill: "#64748b" }} tickLine={false} axisLine={false} />
                <YAxis domain={[-0.5, 1.75]} ticks={[-0.5, 0, 0.5, 1, 1.5]} tickFormatter={(v) => fmtLevel(v)} tick={{ fontSize: 13, fill: "#64748b" }} tickLine={false} axisLine={false} />
                <Tooltip labelFormatter={(ts) => `${dayLabel(ts)} · ${timeLabel(ts)} PHT`} formatter={(v) => [`${fmtLevel(v)} m`, "Iligan Bay"]} />
                <ReferenceLine y={0} stroke="#94a3b8" strokeDasharray="4 4" />
                <ReferenceLine y={HIGH_M} stroke="#c2410c" strokeDasharray="5 4" label={{ value: "High", position: "insideTopRight", fontSize: 13, fill: "#c2410c" }} />
                <ReferenceLine y={LOW_M} stroke="#b7791f" strokeDasharray="5 4" label={{ value: "Low", position: "insideBottomRight", fontSize: 13, fill: "#b7791f" }} />
                <ReferenceLine x={latest} stroke="#0f766e" strokeOpacity=".5" label={{ value: "Now", position: "insideTopLeft", fontSize: 13, fill: "#0f766e" }} />
                <Area isAnimationActive={false} type="monotone" dataKey="pred" stroke="#7fb8b0" strokeWidth={2} strokeDasharray="5 4" fill="none" dot={false} connectNulls={false} />
                <Area isAnimationActive={false} type="monotone" dataKey="obs" stroke="#0f766e" strokeWidth={2.5} fill="url(#wlFill)" dot={false} activeDot={{ r: 4 }} connectNulls={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="db-legend m-hide">
            <span><i className="db-lg-line" /> Recorded</span>
            <span><i className="db-lg-dash" /> Expected tide / MLLW zero</span>
            <span className="wlx-sim">Sample data</span>
          </div>
        </section>

        <LiveCard last={last} />
      </div>

      <div className="db-row wlx-bottom">
        <WeekSamples week={week} />

        <section className="db-card wlx-tides">
          <div className="db-card-title">Tide times today</div>
          <div className="db-card-sub m-hide">High and low water at Iligan Bay</div>
          <div className="wlx-table">
            {extrema.map((e) => (
              <div className="wlx-tide" key={e.ts}>
                <span className={`wlx-badge wlx-badge-${e.kind === "High" ? "normal" : "low"}`}>{e.kind} water</span>
                <span>{timeLabel(e.ts)}<span className="m-hide"> PHT</span></span>
                <b>{fmtLevel(e.v)} m</b>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
