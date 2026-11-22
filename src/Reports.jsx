import React, { useMemo, useState } from "react";
import { Download, FileSpreadsheet, CalendarDays } from "lucide-react";

export default function Report() {
  const [range, setRange] = useState("Daily");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const options = useMemo(
    () => [
      { key: "Daily", label: "Download Daily Report", hint: "Last 24 hours" },
      { key: "Weekly", label: "Download Weekly Report", hint: "Last 7 days" },
      { key: "Monthly", label: "Download Monthly Report", hint: "Last 30 days" },
      { key: "Custom", label: "Download Custom Range Report", hint: "Select date range" },
    ],
    []
  );

  const selected = options.find((o) => o.key === range);

  const onDownload = () => {
    // placeholder: later connect to backend download
    if (range === "Custom") {
      if (!startDate || !endDate) {
        alert("Please select both start and end dates.");
        return;
      }
      alert(`Downloading Custom report from ${startDate} to ${endDate} (placeholder).`);
    } else {
      alert(`Downloading ${range} report (placeholder).`);
    }
  };

  return (
    <div className="rp">
      <div className="rp-head">
        <div>
          <h1 className="rp-title">Report</h1>
          <p className="rp-subtitle">Generate and download inspection/checklist reports</p>
        </div>
      </div>

      <div className="rp-grid">
        {/* LEFT: Controls */}
        <section className="rp-card rp-controls">
          <div className="rp-card-head">
            <div className="rp-icon">
              <FileSpreadsheet size={20} />
            </div>
            <div>
              <div className="rp-card-title">Report Generator</div>
              <div className="rp-card-desc">Choose range and download the Excel report</div>
            </div>
          </div>

          <div className="rp-range">
            {options.map((o) => (
              <button
                key={o.key}
                type="button"
                className={`rp-range-btn ${range === o.key ? "active" : ""}`}
                onClick={() => setRange(o.key)}
              >
                <div className="rp-range-left">
                  <CalendarDays size={18} />
                  <div className="rp-range-text">
                    <div className="rp-range-label">{o.label}</div>
                    <div className="rp-range-hint">{o.hint}</div>
                  </div>
                </div>
                <Download size={18} />
              </button>
            ))}
          </div>

          {range === "Custom" && (
            <div className="rp-custom-dates">
              <div className="rp-date-field">
                <label htmlFor="start-date" className="rp-date-label">Start Date</label>
                <input
                  id="start-date"
                  type="date"
                  className="rp-date-input"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="rp-date-field">
                <label htmlFor="end-date" className="rp-date-label">End Date</label>
                <input
                  id="end-date"
                  type="date"
                  className="rp-date-input"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  min={startDate}
                />
              </div>
            </div>
          )}

          <div className="rp-action">
            <button className="rp-download" type="button" onClick={onDownload}>
              <Download size={18} />
              Download {selected?.key} Report
            </button>

            <div className="rp-note">
              * Report generation may take a few moments depending on the selected range.
            </div>
          </div>
        </section>

        {/* RIGHT: Preview */}
        <section className="rp-card rp-preview">
          <div className="rp-card-head">
            <div className="rp-icon blue">
              <FileSpreadsheet size={20} />
            </div>
            <div>
              <div className="rp-card-title">Report Preview</div>
              <div className="rp-card-desc">Auto-generated checklist template</div>
            </div>
          </div>

          {/* Placeholder preview area */}
          <div className="rp-preview-box">
            <div className="rp-preview-blank">
              <div className="rp-preview-title">Preview Area</div>
              <div className="rp-preview-sub">
                (Excel/PDF preview will appear here)
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}