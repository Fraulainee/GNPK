import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Cctv,
  ChartColumnDecreasing,
  TrendingUp,
  Shield,
  Megaphone,
  FileText
} from "lucide-react";

export default function Sidebar() {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);

  const items = [
    { label: "Dashboard", icon: <LayoutDashboard size={20} />, link: "/" },
    { label: "Live View", icon: <Cctv size={20} />, link: "/liveview" },
    { label: "Room Status", icon: <Shield size={20} />, link: "/roomstatus" },
    { label: "Trends", icon: <ChartColumnDecreasing size={20} />, link: "/trends" },
    { label: "Forecasting", icon: <TrendingUp size={20} />, link: "/forecasting" },
    { label: "Alerts", icon: <Megaphone size={20} />, link: "/alerts" },
    { label: "Reports", icon: <FileText size={20} />, link: "/reports" },
  ];

  return (
    <aside
      className={`sidebar ${collapsed ? "collapsed" : ""}`}
      onMouseEnter={() => setCollapsed(false)}
      onMouseLeave={() => setCollapsed(true)}
    >
      <div className="logo-wrap">
        <div className="logo-icon">P</div>
        {!collapsed && <span className="logo-text">PowerGuard</span>}
      </div>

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
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
