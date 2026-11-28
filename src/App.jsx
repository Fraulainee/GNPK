import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Layout from "./Layout";
import Dashboard from "./Dashboard";
// import RoomStatus from "./RoomStatus"; // hidden for now
import Trends from "./Trends";
import Reports from "./Reports";
import LiveView from "./LiveView";
import AlertsPage from "./AlertsPage";
// import Forecasting from "./Forecasting"; // hidden for now
import WaterLevel from "./WaterLevel";

function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/trends" element={<Trends />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/liveview" element={<LiveView />} />
          <Route path="/waterlevel" element={<WaterLevel />} />
          {/* <Route path="/roomstatus" element={<RoomStatus />} /> */}
          <Route path="/alerts" element={<AlertsPage />} />
          {/* <Route path="/forecasting" element={<Forecasting />} /> */}
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}

export default App;
