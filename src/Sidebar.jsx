import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Cctv,
  ChartColumnDecreasing,
  TrendingUp,
  Shield,
  Megaphone,
  FileText,
  Droplets,
  PanelLeftClose,
  PanelLeftOpen,
  MapPin
} from "lucide-react";

export default function Sidebar() {
  const location = useLocation();
  // Open by default; the user toggles it with the button (choice is remembered)
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem("sidebarCollapsed") === "1"
  );
  useEffect(() => {
    localStorage.setItem("sidebarCollapsed", collapsed ? "1" : "0");
  }, [collapsed]);

  // On phones the sidebar becomes a bottom bar: no hover-collapse, always show labels
  const [isMobile, setIsMobile] = useState(
    () => window.matchMedia("(max-width: 768px)").matches
  );
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const onChange = (e) => setIsMobile(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const showLabels = isMobile || !collapsed;

  const items = [
    { label: "Dashboard", short: "Home", icon: <LayoutDashboard size={20} />, link: "/" },
    { label: "Live View", short: "Live", icon: <Cctv size={20} />, link: "/liveview" },
    { label: "Water Level Monitoring", short: "Water", icon: <Droplets size={20} />, link: "/waterlevel" },
    // Room Status hidden for now
    // { label: "Room Status", icon: <Shield size={20} />, link: "/roomstatus" },
    { label: "Trends", short: "Trends", icon: <ChartColumnDecreasing size={20} />, link: "/trends" },
    // Forecasting hidden for now
    // { label: "Forecasting", icon: <TrendingUp size={20} />, link: "/forecasting" },
    { label: "Alerts", short: "Alerts", icon: <Megaphone size={20} />, link: "/alerts" },
    { label: "Reports", short: "Reports", icon: <FileText size={20} />, link: "/reports" },
  ];

  return (
    <aside
      className={`sidebar ${collapsed && !isMobile ? "collapsed" : ""}`}
    >
      <div className="logo-wrap">
        <div className="logo-icon">G</div>
        {showLabels && (
          <div className="logo-meta">
            <span className="logo-text">GNPK System</span>
            <span className="logo-sub">Seawater Monitor</span>
          </div>
        )}
      </div>

      {showLabels && <div className="sidebar-section">Monitoring</div>}

      <nav className="nav-links">
        {items.map((item) => {
          const active = location.pathname === item.link;
          return (
            <Link
              key={item.label}
              to={item.link}
              className={`sidebar-item ${active ? "active" : ""}`}
            >
              {item.icon}
              {showLabels && <span>{isMobile ? item.short : item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {showLabels && !isMobile && (
        <div className="sidebar-loc">
          <div className="sidebar-loc-title">
            <MapPin size={13} /> GNPK · Kauswagan
          </div>
          <div>Cooling water system</div>
          <div>Iligan Bay, Philippines</div>
        </div>
      )}

      <button
        type="button"
        className="sidebar-item sidebar-toggle"
        onClick={() => setCollapsed((c) => !c)}
        aria-label={collapsed ? "Open sidebar" : "Close sidebar"}
        title={collapsed ? "Open sidebar" : "Close sidebar"}
      >
        {collapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
        {showLabels && <span>Collapse</span>}
      </button>
    </aside>
  );
}
