import React, { useMemo, useState } from "react";
import { jsPDF } from "jspdf";
import { Download, FileText, CalendarDays, MapPin, Waves, ChevronDown } from "lucide-react";
import { fmtLevel, SENSOR_ELEV } from "./waterData";
import { useResults, dayStart, dayLabel, timeLabel, dateKey, RAW_PER_AVG } from "./liveFeed";

// CSV: quote fields that contain commas, quotes or newlines
const csvCell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

function save(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

const stamp = (ts) => `${dayLabel(ts)} · ${timeLabel(ts)} PHT`;

export default function Reports() {
  const { week, latest } = useResults();
  // null = follow the default (start of today / newest average)
  const [pickedStart, setStart] = useState(null);
  const [pickedEnd, setEnd] = useState(null);
  const first = week[0].ts;
  const clamp = (ts) => Math.min(Math.max(ts, first), latest);
  const start = clamp(pickedStart ?? dayStart(latest));
  const end = Math.max(clamp(pickedEnd ?? latest), start);

  const range = week
    .filter((r) => r.ts >= start && r.ts <= end)
    .map((p) => ({ ...p, gap: +(SENSOR_ELEV - p.v).toFixed(2) }));
  const hours = Math.round(((end - start) / 3600000) * 10) / 10;
  const preview = range.slice(-2);

  const onStart = (e) => { const t = +e.target.value; setStart(t); if (t > end) setEnd(t); };
  const onEnd = (e) => { const t = +e.target.value; setEnd(t); if (t < start) setStart(t); };

  const title = `${stamp(start).replace(" PHT", "")} to ${stamp(end)}`;

  const downloadCsv = () => {
    const lines = [
      ["timestamp_pht", "station_id", "level_m_mllw", "air_gap_m", "readings_averaged", "status"],
      ...range.map((p) => [`${dateKey(p.ts)} ${timeLabel(p.ts)}`, "S01", p.v.toFixed(2), p.gap.toFixed(2), RAW_PER_AVG, "Valid"]),
    ].map((r) => r.map(csvCell).join(","));
    // BOM so Excel opens it as UTF-8; CRLF line endings
    const blob = new Blob(["\ufeff" + lines.join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" });
    const tag = (ts) => `${dateKey(ts)}_${timeLabel(ts).replace(":", "")}`;
    save(blob, `GNPK_Bay_Readings_${tag(start)}_to_${tag(end)}.csv`);
  };

  const downloadPdf = () => {
    const vals = range.map((p) => p.v);
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const doc = new jsPDF();
    doc.setFontSize(16); doc.text("GNPK Bay Readings — Summary", 14, 20);
    doc.setFontSize(11);
    [
      `Period: ${title}`,
      "Station: S01 · Iligan Bay · Datum MLLW",
      `Results: ${range.length} five-minute averages (60 readings each)`,
      `Lowest: ${fmtLevel(Math.min(...vals))} m   Mean: ${fmtLevel(mean)} m   Highest: ${fmtLevel(Math.max(...vals))} m`,
      "Sample data — illustrative only.",
    ].forEach((l, i) => doc.text(l, 14, 32 + i * 8));
    doc.save("GNPK_Bay_Summary.pdf");
  };

  const options = useMemo(
    () => week.map((p) => <option key={p.ts} value={p.ts}>{stamp(p.ts)}</option>),
    [week]
  );

  return (
    <div className="pg db">
      <div className="db-head">
        <div>
          <h1 className="dashboard-title">Reports</h1>
          <p className="db-sub m-hide">Choose a period from the past 7 days and download the 5-minute averages.</p>
        </div>
        <span className="db-datum m-hide">CSV EXPORT</span>
      </div>

      <div className="rpx-row">
        <section className="db-card">
          <div className="db-card-title"><span className="m-hide">Export settings</span><span className="m-only">Choose time</span></div>
          <div className="db-card-sub m-hide">Select a date and time range</div>

          <div className="rpx-label">START</div>
          <label className="rpx-field"><CalendarDays size={14} />
            <select aria-label="Start" value={start} onChange={onStart}>{options}</select><ChevronDown size={14} />
          </label>
          <div className="rpx-label">END</div>
          <label className="rpx-field"><CalendarDays size={14} />
            <select aria-label="End" value={end} onChange={onEnd}>{options}</select><ChevronDown size={14} />
          </label>
          <div className="rpx-label m-hide">STATION</div>
          <label className="rpx-field m-hide"><MapPin size={14} />
            <select aria-label="Station"><option>S01 · Iligan Bay</option></select><ChevronDown size={14} />
          </label>
          <div className="rpx-label m-hide">VERTICAL DATUM</div>
          <label className="rpx-field m-hide"><Waves size={14} />
            <select aria-label="Datum"><option>Mean Lower Low Water (MLLW)</option></select><ChevronDown size={14} />
          </label>

          <button type="button" className="rpx-btn rpx-primary" onClick={downloadCsv}><Download size={15} /> <span>Download <span className="m-hide">CSV (.csv)</span><span className="m-only">report</span></span></button>
          <button type="button" className="rpx-btn" onClick={downloadPdf}><FileText size={15} /> <span><span className="m-hide">Download </span>PDF summary</span></button>

          <div className="alx-box rpx-cov m-hide">
            <b>Period coverage</b>
            <div>{hours} hours · {range.length.toLocaleString()} averages</div>
            <small>Iligan Bay · one average every 5 minutes</small>
          </div>
        </section>

        <section className="db-card m-hide">
          <div className="db-card-title">CSV report preview</div>
          <div className="db-card-sub">Example rows from the water level report</div>

          <div className="rpx-sheet">
            <div className="rpx-sheet-head">
              <div>
                <small>GNPK SYSTEM</small>
                <div className="rpx-file">GNPK_Bay_Readings.csv</div>
                <small>GNPower Kauswagan Power Station</small>
              </div>
              <span className="rpx-chip">SAMPLE DATA</span>
            </div>
            <div className="rpx-meta">
              <div><div className="lvx-field-label">REPORTING PERIOD</div><b>{title}</b></div>
              <div className="rpx-right"><div className="lvx-field-label">VERTICAL DATUM</div><b>MLLW (0.000 m)</b></div>
            </div>
            <div className="rpx-table">
              <div className="rpx-tr rpx-th"><span>TIMESTAMP (PHT)</span><span>STATION ID</span><span>LEVEL (M MLLW)</span><span>AIR GAP (M)</span><span>STATUS</span></div>
              {preview.map((p) => (
                <div className="rpx-tr" key={p.ts}>
                  <b>{dayLabel(p.ts)} {timeLabel(p.ts)}</b><span className="db-pos">S01</span><span className="db-pos">{fmtLevel(p.v)}</span><span className="db-pos">{p.gap.toFixed(2)}</span><b>Valid</b>
                </div>
              ))}
            </div>
            <div className="alx-box rpx-contents">
              <b>Report contents</b>
              <div>Each row is one 5-minute average of 60 bay logger readings.</div>
              <small>The selected period is exported as a CSV file (.csv), which opens in Excel.</small>
            </div>
            <div className="rpx-foot"><span>Time zone PHT (UTC+8)</span><b>{preview.length} of {range.length.toLocaleString()} rows</b></div>
          </div>
        </section>
      </div>
    </div>
  );
}
