import React, { useMemo, useState } from "react";
import { Video, Wifi, WifiOff, Maximize2 } from "lucide-react";

// Single overlay for ALL camera windows
const OVERLAY_SRC = "/overlays/cam-overlay-1.jpg";

export default function LiveView() {
  const [selected, setSelected] = useState(null);

  // Dummy camera list (replace later with real feeds)
  const cams = useMemo(
    () => [
      { id: "A_110", label: "110 V Charging Panel A", status: "online" },
      { id: "B_110", label: "110 V Charging Panel B", status: "online" },
      { id: "C_110", label: "110 V Charging Panel C", status: "online" },

      { id: "A1_220", label: "220 V Charging Panel A1", status: "online" },
      { id: "B1_220", label: "220 V Charging Panel B1", status: "offline" },
      { id: "C1_220", label: "220 V Charging Panel C1", status: "online" },

      { id: "A2_110", label: "110 V Charging Panel A2", status: "online" },
      { id: "B2_110", label: "110 V Charging Panel B2", status: "online" },
      { id: "C2_110", label: "110 V Charging Panel C2", status: "offline" },
    ],
    []
  );

  return (
    <div className="lv">
      <div className="lv-head">
        <div>
          <h1 className="lv-title">Live View</h1>
          <p className="lv-subtitle">
            Real-time camera monitoring for charging panels
          </p>
        </div>
      </div>

      <div className="lv-grid">
        {cams.map((cam) => (
          <button
            key={cam.id}
            className="lv-tile"
            onClick={() => setSelected(cam)}
            type="button"
          >
            <div className="lv-tile-top">
              <div className="lv-tile-label">{cam.label}</div>

              <div className={`lv-pill ${cam.status}`}>
                {cam.status === "online" ? <Wifi size={14} /> : <WifiOff size={14} />}
                <span>{cam.status === "online" ? "Online" : "Offline"}</span>
              </div>
            </div>

            <div className="lv-camcard">
              <div className="lv-camtag">
                <Video size={14} />
                <span>{cam.id}</span>
              </div>

              {/* FEED WRAPPER */}
              <div className="lv-feedWrap">
                {/* Replace this with real <video> or <img> later */}
                <div className="lv-camfake" />

                {/* Fixed overlay */}
                <div
                  className="lv-overlay"
                  style={{ backgroundImage: `url("${OVERLAY_SRC}")` }}
                />
              </div>

              <div className="lv-hover">
                <Maximize2 size={16} />
                <span>Open</span>
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Modal preview */}
      {selected && (
        <div className="lv-modal" onClick={() => setSelected(null)}>
          <div className="lv-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="lv-modal-head">
              <div className="lv-modal-title">{selected.label}</div>
              <button
                className="lv-close"
                onClick={() => setSelected(null)}
                type="button"
              >
                Close
              </button>
            </div>

            <div className="lv-modal-body">
              <div className="lv-modal-cam">
                <div className="lv-feedWrap lv-feedWrap--modal">
                  <div className="lv-camfake" />

                  <div
                    className="lv-overlay"
                    style={{ backgroundImage: `url("${OVERLAY_SRC}")` }}
                  />
                </div>
              </div>

              <div className="lv-modal-meta">
                <div className="lv-meta-row">
                  <span>ID: </span>
                  <strong>{selected.id}</strong>
                </div>
                <div className="lv-meta-row">
                  <span>Status: </span>
                  <strong>{selected.status}</strong>
                </div>

                <div className="lv-meta-hint">
                  Click outside the modal or the "Close" button to exit preview.
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
