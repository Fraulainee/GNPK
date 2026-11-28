// Simulated live feed for Iligan Bay (S01). Dummy data — not a real sensor or tide table.
// The sensor "reads" every 5 seconds; every 5 minutes the 60 readings are averaged
// into one result. All pages use these results. Each value is derived from its
// timestamp, so history stays the same after a reload and on every device.
import { useEffect, useState } from "react";
import { SAMPLE_MIN } from "./waterData";

export const RAW_MS = 5 * 1000;
export const STEP_MS = SAMPLE_MIN * 60 * 1000;
export const RAW_PER_AVG = STEP_MS / RAW_MS; // 60 readings per result
export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;
export const WEEK_SAMPLES = (7 * DAY_MS) / STEP_MS; // 2016 results
const PHT_MS = 8 * HOUR_MS; // Philippine time, UTC+8, no daylight saving
const ANCHOR = Date.UTC(2026, 10, 23, 4, 0); // a high water at 12:00 PHT

// Smooth mixed semidiurnal tide (m MLLW)
export function tideModel(ts) {
  const h = (ts - ANCHOR) / HOUR_MS;
  return 0.31 + 0.5 * Math.cos((2 * Math.PI * h) / 12.42) + 0.06 * Math.cos((2 * Math.PI * h) / 23.93);
}

// One 5-second reading: tide plus repeatable wave ripple of about ±3 cm
export function rawReading(ts) {
  const x = Math.sin((ts / RAW_MS) * 78.233) * 43758.5453;
  return +(tideModel(ts) + (x - Math.floor(x) - 0.5) * 0.06).toFixed(3);
}

// Result for the slot ending at `end`: mean of the 60 readings in (end − 5 min, end]
const cache = new Map();
export function averagedReading(end) {
  let v = cache.get(end);
  if (v === undefined) {
    let sum = 0;
    for (let i = 0; i < RAW_PER_AVG; i++) sum += rawReading(end - i * RAW_MS);
    v = +(sum / RAW_PER_AVG).toFixed(3);
    cache.set(end, v);
    if (cache.size > WEEK_SAMPLES * 2) cache.delete(cache.keys().next().value);
  }
  return { ts: end, v };
}

// Last 7 days of results, oldest first, ending at `latest`
export const weekOfResults = (latest) =>
  Array.from({ length: WEEK_SAMPLES }, (_, i) => averagedReading(latest - (WEEK_SAMPLES - 1 - i) * STEP_MS));

// The newest `hours` of a result list, including both ends
export const lastHours = (week, hours) => week.slice(-((hours * HOUR_MS) / STEP_MS + 1));

// Start of the Philippine calendar day containing `ts`
export const dayStart = (ts) => Math.floor((ts + PHT_MS) / DAY_MS) * DAY_MS - PHT_MS;

const pht = (ts) => new Date(ts + PHT_MS).toISOString();
export const timeLabel = (ts) => pht(ts).slice(11, 16);
export const dateKey = (ts) => pht(ts).slice(0, 10);
export const dayLabel = (ts) =>
  new Date(ts + PHT_MS).toLocaleDateString("en-GB", { timeZone: "UTC", day: "2-digit", month: "short" });

// Round-hour axis ticks (Philippine time) covering a result list
export function hourTicks(data, stepHours) {
  const step = stepHours * HOUR_MS;
  const first = data[0].ts;
  const ticks = [];
  for (let t = dayStart(first); t <= data[data.length - 1].ts; t += step) if (t >= first) ticks.push(t);
  return ticks;
}

// Current time rounded down to `resolution`; re-renders only when that changes
function useClock(resolution) {
  const round = () => Math.floor(Date.now() / resolution) * resolution;
  const [t, setT] = useState(round);
  useEffect(() => {
    const id = setInterval(() => setT(Math.floor(Date.now() / resolution) * resolution), 1000);
    return () => clearInterval(id);
  }, [resolution]);
  return t;
}

// The week of results; updates when a new 5-minute average is ready
export function useResults() {
  const latest = useClock(STEP_MS);
  const [week, setWeek] = useState(() => weekOfResults(latest));
  if (week[week.length - 1].ts !== latest) setWeek(weekOfResults(latest));
  const last = week[week.length - 1];
  return { latest: last.ts, week, last, prev: week[week.length - 2] };
}

// The newest 5-second reading and progress toward the next average
export function useLiveReading() {
  const ts = useClock(RAW_MS);
  const v = rawReading(ts);
  return {
    ts,
    v,
    delta: +(v - rawReading(ts - RAW_MS)).toFixed(3),
    collected: (ts % STEP_MS) / RAW_MS, // readings since the last result
  };
}

// Countdown to the next result, ticking every second
export function useCountdown() {
  const now = useClock(1000);
  const [openedAt] = useState(() => Math.floor(Date.now() / STEP_MS) * STEP_MS);
  const slot = Math.floor(now / STEP_MS) * STEP_MS;
  return { msToNext: slot + STEP_MS - now, received: Math.max(0, (slot - openedAt) / STEP_MS) };
}
