import React, { useEffect, useRef, useState } from "react";
import { ResponsiveContainer, LineChart, Line, CartesianGrid, XAxis, YAxis, Tooltip } from "recharts";
import { CheckCircle2, AlertTriangle } from "lucide-react";
import LevelChart from "./LevelChart";
import { fmtLevel, statusOf, levelOf as level, LOW_LIMIT, HIGH_LIMIT } from "./waterData";
import { useFeed, timeLabel, dayLabel, DAY_MS, dayStart, STEP_MS as SLOT_MS, STALE_MS } from "./liveFeed";

/* ---------------------------------------------------------
   REAL DATA from the sensor: Mega -> LoRa -> Uno -> Backend
   (Backend/src/waterLevel.js). Asked for every 5 seconds.
--------------------------------------------------------- */

const STATUS_LABEL = { normal: "Normal", high: "High level", low: "Low level" };

const age = (ms) =>
  ms < 60000 ? `${Math.max(0, Math.round(ms / 1000))} s ago` : `${Math.round(ms / 60000)} min ago`;

// Philippine time with seconds
const clock = (ts) => new Date(ts).toLocaleTimeString("en-GB", { timeZone: "Asia/Manila" });

const GAP_MS = 2 * 60 * 1000; // a longer silence breaks the line
const PX_PER_MIN = 96; // 8 px between 5-second readings, so each circle shows
const TICK_MS = 60 * 1000;
const AXIS_STEPS = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1];
const MARGIN = { top: 8, right: 0, left: 0, bottom: 0 };
const TICK_STYLE = { fontSize: 13, fill: "#64748b" };
const TILE_MS = 10 * TICK_MS; // the graph is drawn in 10-minute tiles
const TILE_PX = 10 * PX_PER_MIN;
const GRAPH_H = 306; // .wlx-daygraph height less the scrollbar

// Round level ticks, shared by the fixed axis and the scrolling graph
function levelTicks(values) {
  const min = values.length ? Math.min(...values) : 0;
  const max = values.length ? Math.max(...values) : 0;
  const step = AXIS_STEPS.find((s) => (max - min) / s <= 4) ?? 2;
  const low = Math.floor(min / step - 0.5);
  const high = Math.ceil(max / step + 0.5);
  return Array.from({ length: high - low + 1 }, (_, i) => +((low + i) * step).toFixed(2));
}

// The graph keeps growing through the Philippine day, scrolls sideways and starts
// again at midnight; the list holds the readings since the last 5-minute mark
function LiveMonitor({ today, readings, now }) {
  const from = dayStart(now);
  const points = [];
  for (const r of [...today, ...readings]) {
    if (r.cm === null || r.ts < from) continue;
    const prev = points[points.length - 1];
    if (prev && r.ts - prev.ts > GAP_MS) points.push({ ts: prev.ts + 1, v: null });
    points.push({ ts: r.ts, v: +level(r.cm).toFixed(3) });
  }

  const yTicks = levelTicks(points.filter((p) => p.v !== null).map((p) => p.v));
  const yDomain = [yTicks[0], yTicks[yTicks.length - 1]];

  const box = useRef(null);
  const [view, setView] = useState({ first: 0, last: 2, width: 960 }); // tiles to draw, box width
  const measure = () => {
    const el = box.current;
    if (!el) return;
    const width = el.clientWidth || 960;
    const first = Math.max(0, Math.floor((el.scrollLeft - width) / TILE_PX));
    const last = Math.floor((el.scrollLeft + 2 * width) / TILE_PX);
    // same object unless something changed, so scrolling rarely redraws
    setView((v) => (v.first === first && v.last === last && v.width === width ? v : { first, last, width }));
  };

  // One minute of room each side; never narrower than the box
  const start = Math.floor((points[0]?.ts ?? now) / TICK_MS) * TICK_MS - TICK_MS;
  const end = Math.max(Math.ceil(now / TICK_MS) * TICK_MS + TICK_MS, start + (view.width / PX_PER_MIN) * TICK_MS);
  const toPx = (ts) => ((ts - start) / 60000) * PX_PER_MIN;

  // A day is too wide to draw at once: only the tiles on and next to the screen.
  // A tile stays where it is, so nothing shifts while scrolling.
  const tiles = [];
  for (let i = view.first; i <= view.last && i * TILE_PX < toPx(end); i++) {
    const t0 = start + i * TILE_MS;
    tiles.push({
      i,
      domain: [t0, t0 + TILE_MS],
      ticks: Array.from({ length: 11 }, (_, k) => t0 + k * TICK_MS),
      data: points.filter((p) => p.ts >= t0 - GAP_MS && p.ts <= t0 + TILE_MS + GAP_MS),
    });
  }

  // Stay on the newest reading unless the user has scrolled back
  const follow = useRef(true);
  const lastTs = points[points.length - 1]?.ts;
  useEffect(() => {
    const el = box.current;
    if (!el || !follow.current) return;
    // wait a frame so the graph has its new width
    const frame = requestAnimationFrame(() => {
      el.scrollLeft = el.scrollWidth;
      measure();
    });
    return () => cancelAnimationFrame(frame);
  }, [lastTs, end]);
  const onScroll = (e) => {
    const el = e.currentTarget;
    follow.current = el.scrollWidth - el.clientWidth - el.scrollLeft < 40;
    measure();
  };

  return (
    <section className="db-card wlx-history">
      <div className="db-card-title">Live monitor</div>
      <div className="db-card-sub">Today, {dayLabel(now)} (PHT) · scroll sideways for earlier times</div>
      <div className="wlx-daygraph">
        <div className="wlx-daygraph-axis" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={yDomain.map((v) => ({ v }))} margin={MARGIN}>
              <XAxis tick={false} tickLine={false} axisLine={false} />
              <YAxis width={52} domain={yDomain} ticks={yTicks} interval={0} tickFormatter={(v) => fmtLevel(v)} tick={TICK_STYLE} tickLine={false} axisLine={false} />
              <Line isAnimationActive={false} dataKey="v" stroke="none" dot={false} activeDot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="wlx-daygraph-scroll" ref={box} onScroll={onScroll} tabIndex={0} role="region" aria-label="Live graph, scrolls sideways">
          <div style={{ width: toPx(end), height: GRAPH_H, position: "relative", overflow: "hidden" }}>
            {tiles.map((t) => (
              <div key={t.i} style={{ position: "absolute", top: 0, left: t.i * TILE_PX }}>
                <LineChart width={TILE_PX} height={GRAPH_H} data={t.data} margin={MARGIN}>
                  <CartesianGrid stroke="#e3ece8" />
                  <XAxis dataKey="ts" type="number" domain={t.domain} allowDataOverflow interval={0} ticks={t.ticks} tickFormatter={timeLabel} tick={TICK_STYLE} tickLine={false} axisLine={false} />
                  <YAxis hide domain={yDomain} ticks={yTicks} />
                  <Tooltip isAnimationActive={false} labelFormatter={(ts) => `${clock(ts)} PHT`} formatter={(v) => [`${fmtLevel(v)} m`, "Reading"]} />
                  <Line isAnimationActive={false} dataKey="v" stroke="#0f766e" strokeWidth={1.5} dot={{ r: 3, fill: "#fff", strokeWidth: 1.5 }} />
                </LineChart>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="wlx-scroll" tabIndex={0} role="region" aria-label="Live readings">
        <div className="wlx-tr wlx-th"><span>TIME (PHT)</span><span>LEVEL (M MLLW)</span><span>DISTANCE</span></div>
        {[...readings].reverse().map((r) => (
          <div className="wlx-tr" key={r.ts}>
            <span>{clock(r.ts)}</span>
            <b>{r.cm === null ? "no reading" : fmtLevel(level(r.cm))}</b>
            <span>{r.cm === null ? "–" : `${r.cm} cm`}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

const PER_AVERAGE = 60; // 5 minutes at one reading every 5 seconds

function Progress({ count }) {
  const shown = Math.min(count, PER_AVERAGE);
  return (
    <div className="wlx-prog" aria-label={`${shown} of ${PER_AVERAGE} readings collected for the next average`}>
      <div className="wlx-prog-top"><span>Next average</span><b>{shown} / {PER_AVERAGE} readings</b></div>
      <div className="wlx-prog-bar"><i style={{ width: `${(shown / PER_AVERAGE) * 100}%` }} /></div>
    </div>
  );
}

function Value({ title, cm, note, collected }) {
  return (
    <section className="db-card">
      <div className="db-card-title">{title}</div>
      <div className="lvx-hero">
        <div>
          <div className="lvx-hero-line">
            <div className="lvx-hero-value">{cm == null ? "–" : fmtLevel(level(cm))}</div>
            <div className="lvx-hero-unit">m MLLW</div>
          </div>
          <div className="lvx-hero-note">{note}</div>
        </div>
      </div>
      {collected != null && <Progress count={collected} />}
      <div className="db-kv"><span>Measured distance</span><b>{cm == null ? "–" : `${cm} cm`}</b></div>
    </section>
  );
}

export default function WaterLevel() {
  const { data, error } = useFeed();
  const latest = data?.latest;
  const averages = data?.averages ?? [];
  const average = averages[averages.length - 1];
  const stale = !latest || data.now - latest.ts > STALE_MS;
  const shownCm = stale ? null : latest.cm;
  const status = shownCm == null ? null : statusOf(level(shownCm));

  let problem = null;
  if (error) problem = "Cannot reach the server. Values shown may be old.";
  else if (!data) problem = "Loading…";
  else if (!data.connected) problem = "The receiver is not connected to the server.";
  else if (!latest) problem = "Waiting for the first message from the sensor.";
  else if (stale) problem = `No message from the sensor for ${age(data.now - latest.ts).replace(" ago", "")}.`;
  else if (latest.cm === null) problem = "The sensor is not answering.";

  const chart = averages.filter((a) => a.ts > data.now - DAY_MS).map((a) => ({ ts: a.ts, v: +level(a.cm).toFixed(3) }));

  return (
    <div className="pg db wlr">
      <div className="db-head">
        <div>
          <h1 className="dashboard-title">Water Level Monitoring</h1>
          <p className="db-sub m-hide">Live sensor readings, a new one about every 5 seconds, with 5-minute averages.</p>
        </div>
        <span className="db-datum m-hide">DATUM · MLLW</span>
      </div>

      <div className={`wlx-banner wlx-banner-${problem ? "low" : status}`} role="status">
        {!problem && status === "normal" ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />}
        <div>
          {problem ?? <><b>{STATUS_LABEL[status]}.</b> Limits: {fmtLevel(LOW_LIMIT)} to {fmtLevel(HIGH_LIMIT)} m.</>}
        </div>
      </div>

      <div className="db-row wlx-pair">
        <Value
          title="Latest reading"
          cm={shownCm}
          note={latest ? `Received ${age(data.now - latest.ts)}` : "Nothing received yet"}
        />
        <Value
          title="5-minute average"
          cm={average?.cm}
          collected={(data?.current ?? []).filter((r) => r.cm !== null).length}
          note={average ? `${dayLabel(average.ts)} ${timeLabel(average.ts)} PHT · ${average.n} reading${average.n > 1 ? "s" : ""}` : "Ready at the next 5-minute mark"}
        />
      </div>

      {data && <LiveMonitor today={data.today} readings={data.current ?? []} now={data.now} />}

      <section className="db-card wlx-history">
        <div className="db-card-title">Last 24 hours</div>
        <div className="db-card-sub">5-minute averages · m MLLW</div>
        <div className="db-chart">
          {chart.length > 1
            ? <LevelChart data={chart} stepHours={chart[chart.length - 1].ts - chart[0].ts > DAY_MS / 4 ? 3 : 1} id="wlFill" />
            : <p className="db-card-sub">The chart appears after two 5-minute averages.</p>}
        </div>
      </section>

      <section className="db-card">
        <div className="db-card-title">5-minute averages</div>
        <div className="db-card-sub">Last 7 days, newest first</div>
        <div className="wlx-scroll" tabIndex={0} role="region" aria-label="Water level readings">
          <div className="wlx-tr wlx-th"><span>TIME (PHT)</span><span>LEVEL (M MLLW)</span><span>STATUS</span></div>
          {[...averages].reverse().map((a) => {
            const st = statusOf(level(a.cm));
            return (
              <div className="wlx-tr" key={a.ts}>
                <span>{dayLabel(a.ts)} · {timeLabel(a.ts)}</span>
                <b>{fmtLevel(level(a.cm))}</b>
                <span className={`wlx-badge wlx-badge-${st}`}>{STATUS_LABEL[st]}</span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
