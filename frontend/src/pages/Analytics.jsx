import { useEffect, useState } from "react";
import api from "../services/api";
import "../styles/analytics.css";

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  LineElement,
  PointElement,
  Tooltip,
  Legend,
} from "chart.js";

import { Bar, Pie, Line } from "react-chartjs-2";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  LineElement,
  PointElement,
  Tooltip,
  Legend
);

function Analytics() {
  const [stats, setStats] = useState({
  file_events: 0,
  system_events: 0,
  network_events: 0,
  usb_events: 0,
  log_events: 0,
  evidence: 0,
  alerts: 0,
});
  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const res = await api.get("/dashboard-stats");
      setStats(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const values = [
    stats.file_events,
    stats.system_events,
    stats.network_events,
    stats.usb_events,
    stats.log_events,
  ];

  const labels = [
    "Files",
    "System",
    "Network",
    "USB",
    "Logs",
  ];

  const colors = [
    "#2563eb",
    "#16a34a",
    "#ea580c",
    "#9333ea",
    "#dc2626",
  ];

  const chartData = {
    labels,
    datasets: [
      {
        label: "Events",
        data: values,
        backgroundColor: colors,
        borderColor: colors,
        fill: false,
        tension: 0.3,
      },
    ],
  };
const totalEvents =
  stats.file_events +
  stats.system_events +
  stats.network_events +
  stats.usb_events +
  stats.log_events;

const eventMap = {
  "File Events": stats.file_events,
  "System Events": stats.system_events,
  "Network Events": stats.network_events,
  "USB Events": stats.usb_events,
  "Log Events": stats.log_events,
};

const highestActivity = Object.keys(eventMap).reduce((a, b) =>
  eventMap[a] > eventMap[b] ? a : b
);

const lowestActivity = Object.keys(eventMap).reduce((a, b) =>
  eventMap[a] < eventMap[b] ? a : b
);
  return (
    <div className="analytics">

      <h1>📊 Analytics Dashboard</h1>
      <div className="stats-grid">

  <div className="stat-box">
    <h4>File Events</h4>
    <h2>{stats.file_events}</h2>
  </div>

  <div className="stat-box">
    <h4>System Events</h4>
    <h2>{stats.system_events}</h2>
  </div>

  <div className="stat-box">
    <h4>Network Events</h4>
    <h2>{stats.network_events}</h2>
  </div>

  <div className="stat-box">
    <h4>USB Events</h4>
    <h2>{stats.usb_events}</h2>
  </div>

  <div className="stat-box">
    <h4>Log Events</h4>
    <h2>{stats.log_events}</h2>
  </div>

  <div className="stat-box">
    <h4>Evidence</h4>
    <h2>{stats.evidence}</h2>
  </div>

</div>

      <div className="analytics-grid">

        <div className="analytics-card">
          <h3>Event Statistics</h3>
          <Bar data={chartData} />
        </div>

        <div className="analytics-card">
          <h3>Distribution</h3>
          <Pie data={chartData} />
        </div>

      </div>

      <div className="analytics-card full-width">

        <h3>Overall Trend</h3>

        <Line data={chartData} />
<div className="analytics-card full-width">

  <h3>Analytics Summary</h3>

  <div className="summary-grid">

    <div className="summary-item">
      <strong>Total Events</strong>
      <p>{totalEvents}</p>
    </div>

    <div className="summary-item">
      <strong>Highest Activity</strong>
      <p>{highestActivity}</p>
    </div>

    <div className="summary-item">
      <strong>Lowest Activity</strong>
      <p>{lowestActivity}</p>
    </div>

    <div className="summary-item">
      <strong>Evidence Files</strong>
      <p>{stats.evidence}</p>
    </div>

    <div className="summary-item">
      <strong>Alerts</strong>
      <p>{stats.alerts}</p>
    </div>

    <div className="summary-item">
      <strong>Monitoring Status</strong>
      <span className="status-active">
        ACTIVE
      </span>
    </div>

  </div>

</div>
      </div>

    </div>
  );
}

export default Analytics;