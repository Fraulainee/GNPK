// Live sensor data for every page. LiveData.jsx asks the backend every 2 s;
// the hooks below shape it. A "result" is one 5-minute average, { ts, v, n }.
import { createContext, useContext, useMemo } from "react";
import { SAMPLE_MIN, levelOf } from "./waterData";

export const STEP_MS = SAMPLE_MIN * 60 * 1000;
export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;
export const STALE_MS = 30 * 1000; // several missed 5-second messages
const PHT_MS = 8 * HOUR_MS; // Philippine time, UTC+8, no daylight saving

export const FeedContext = createContext({ data: null, error: false });
export const useFeed = () => useContext(FeedContext);

// all: up to 30 days of results; week: the last 7 of them. Gaps are left out.
export function useResults() {
  const averages = useFeed().data?.averages;
  return useMemo(() => {
    const all = (averages ?? []).map((a) => ({ ts: a.ts, v: levelOf(a.cm), n: a.n }));
    const week = lastHours(all, 7 * 24);
    const last = week.at(-1) ?? null;
    return { all, week, last, latest: last?.ts ?? null };
  }, [averages]);
}

// The newest reading; cm is null when there is no usable value right now
export function useLiveReading() {
  const { data, error } = useFeed();
  const latest = data?.latest;
  const stale = error || !latest || data.now - latest.ts > STALE_MS;
  return {
    now: data?.now ?? 0, // server time
    ts: latest?.ts ?? null,
    cm: stale ? null : latest.cm,
    stale,
    connected: !error && !!data?.connected,
    collected: data?.current?.filter((r) => r.cm !== null).length ?? 0,
  };
}

// Mean per clock hour, to keep long-range charts light
export function hourlyMeans(results) {
  const hours = new Map();
  for (const r of results) {
    const key = Math.floor(r.ts / HOUR_MS) * HOUR_MS; // UTC+8 shares hour boundaries
    const h = hours.get(key) ?? { sum: 0, n: 0 };
    h.sum += r.v;
    h.n += 1;
    hours.set(key, h);
  }
  return [...hours].map(([ts, h]) => ({ ts, v: +(h.sum / h.n).toFixed(3) }));
}

// The results within `hours` of the newest one
export const lastHours = (results, hours) =>
  results.filter((r) => r.ts >= results[results.length - 1].ts - hours * HOUR_MS);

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
