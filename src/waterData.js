// Shared water level settings and helpers (m relative to MLLW). Illustrative only.
export const SAMPLE_MIN = 5;    // one result every 5 minutes
export const SENSOR_ELEV = 3.6; // surveyed sensor face elevation
export const LOW_LIMIT = -0.1;  // low-level alert limit
export const HIGH_LIMIT = 1.65; // high-level alert limit

// Sensor distance (cm) -> water surface elevation (m MLLW)
export const levelOf = (cm) => +(SENSOR_ELEV - cm / 100).toFixed(3);

export const fmtLevel = (n, signed = true) =>
  `${n < 0 ? "−" : signed ? "+" : ""}${Math.abs(n).toFixed(2)}`;

export const statusOf = (v) => (v >= HIGH_LIMIT ? "high" : v <= LOW_LIMIT ? "low" : "normal");

// High and low water turning points in a series
export function tideExtrema(series) {
  const out = [];
  for (let i = 1; i < series.length - 1; i++) {
    const a = series[i - 1].v, b = series[i].v, c = series[i + 1].v;
    if (b > a && b >= c) out.push({ ...series[i], kind: "High" });
    else if (b < a && b <= c) out.push({ ...series[i], kind: "Low" });
  }
  return out;
}

// Alert episodes: each stretch of results beyond a limit, oldest first.
// `end` is the first result back in range (null while still active).
export function alertEpisodes(results) {
  const out = [];
  let open = null;
  for (const r of results) {
    const status = statusOf(r.v);
    if (open && status !== open.kind) {
      open.end = r;
      open = null;
    }
    if (status === "normal") continue;
    if (!open) {
      open = { kind: status, start: r, end: null, extreme: r };
      out.push(open);
    } else if (status === "low" ? r.v < open.extreme.v : r.v > open.extreme.v) {
      open.extreme = r;
    }
  }
  return out;
}
