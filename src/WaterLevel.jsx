import React from "react";
import { ResponsiveContainer, LineChart, Line, CartesianGrid, XAxis, YAxis, Tooltip } from "recharts";
import { CheckCircle2, AlertTriangle } from "lucide-react";
import LevelChart from "./LevelChart";
import { fmtLevel, statusOf, levelOf as level, LOW_LIMIT, HIGH_LIMIT } from "./waterData";
import { useFeed, timeLabel, dayLabel, DAY_MS, STEP_MS as SLOT_MS, STALE_MS } from "./liveFeed";

/* ---------------------------------------------------------
   REAL DATA from the sensor: Mega -> LoRa -> Uno -> Backend
   (Backend/src/waterLevel.js). Asked for every 5 seconds.
--------------------------------------------------------- */

const STATUS_LABEL = { normal: "Normal", high: "High level", low: "Low level" };

const age = (ms) =>
  ms < 60000 ? `${Math.max(0, Math.round(ms / 1000))} s ago` : `${Math.round(ms / 60000)} min ago`;

// Philippine time with seconds
const clock = (ts) => new Date(ts).toLocaleTimeString("en-GB", { timeZone: "Asia/Manila" });

// Every reading since the last 5-minute mark; starts again after each average
function LiveMonitor({ readings, now }) {
  const end = Math.floor(now / SLOT_MS) * SLOT_MS + SLOT_MS;
  const left = Math.max(0, Math.round((end - now) / 1000));
  const good = readings.filter((r) => r.cm !== null);
  const points = good.map((r) => ({ ts: r.ts, v: +level(r.cm).toFixed(3) }));
  return (
    <section className="db-card wlx-history">
      <div className="db-card-title">Live monitor</div>
      <div className="db-card-sub">
        {good.length} reading{good.length === 1 ? "" : "s"} so far · average at {timeLabel(end)} PHT, in {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
      </div>
      <div className="db-chart">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 8, right: 18, left: -8, bottom: 0 }}>
            <CartesianGrid stroke="#e3ece8" />
            <XAxis dataKey="ts" type="number" domain={[end - SLOT_MS, end]} ticks={[0, 1, 2, 3, 4, 5].map((i) => end - SLOT_MS + i * 60000)} tickFormatter={timeLabel} tick={{ fontSize: 13, fill: "#64748b" }} tickLine={false} axisLine={false} />
            <YAxis domain={["auto", "auto"]} tickFormatter={(v) => fmtLevel(v)} tick={{ fontSize: 13, fill: "#64748b" }} tickLine={false} axisLine={false} />
            <Tooltip labelFormatter={(ts) => `${clock(ts)} PHT`} formatter={(v) => [`${fmtLevel(v)} m`, "Reading"]} />
            <Line isAnimationActive={false} dataKey="v" stroke="#0f766e" strokeWidth={2} dot={{ r: 2 }} />
          </LineChart>
        </ResponsiveContainer>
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

      {data && <LiveMonitor readings={data.current ?? []} now={data.now} />}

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
