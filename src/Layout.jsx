// Layout.jsx
import React, { useEffect, useState } from "react";
import Sidebar from "./Sidebar";

function useManilaNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export default function Layout({ children }) {
  const now = useManilaNow();
  const opts = { timeZone: "Asia/Manila" };
  const date = now.toLocaleDateString("en-GB", { ...opts, day: "2-digit", month: "short", year: "numeric" });
  const time = now.toLocaleTimeString("en-US", { ...opts, hour: "2-digit", minute: "2-digit" });

  return (
    <div className="layout">
      <Sidebar />
      <div className="main-col">
        <header className="topbar">
          <span className="topbar-crumb m-hide">GNPK / COOLING WATER SYSTEM</span>
          <div className="topbar-right">
            <span className="topbar-pill">SAMPLE DATA</span>
            <span className="topbar-date">{date} · {time}</span>
          </div>
        </header>
        <main className="main">{children}</main>
        <footer className="app-footer m-hide">
          <span>GNPK Seawater Level Monitoring</span>
          <span>ILLUSTRATIVE SCREEN · PHT (UTC+8)</span>
        </footer>
      </div>
    </div>
  );
}
