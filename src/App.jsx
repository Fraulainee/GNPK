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
import { LiveData, NeedsAverages } from "./LiveData";

function App() {
  return (
    <BrowserRouter>
      <LiveData>
      <Layout>
        <Routes>
          <Route path="/" element={<NeedsAverages><Dashboard /></NeedsAverages>} />
          <Route path="/trends" element={<NeedsAverages><Trends /></NeedsAverages>} />
          <Route path="/reports" element={<NeedsAverages><Reports /></NeedsAverages>} />
          <Route path="/liveview" element={<LiveView />} />
          <Route path="/waterlevel" element={<WaterLevel />} />
          {/* <Route path="/roomstatus" element={<RoomStatus />} /> */}
          <Route path="/alerts" element={<NeedsAverages><AlertsPage /></NeedsAverages>} />
          {/* <Route path="/forecasting" element={<Forecasting />} /> */}
        </Routes>
      </Layout>
      </LiveData>
    </BrowserRouter>
  );
}

export default App;
