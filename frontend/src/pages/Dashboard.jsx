import { useEffect, useState } from "react";
import api from "../services/api";

import "./../styles/dashboard.css";

import StatCard from "../components/StatCard";
import RecentActivity from "../components/RecentActivity";
import AlertPanel from "../components/AlertPanel";

import {
  FaFolder,
  FaDesktop,
  FaNetworkWired,
  FaUsb,
  FaFileAlt,
  FaFingerprint,
  FaBell,
  FaMicrochip,
  FaServer,
  FaHeartbeat,
  FaHdd,
 
} from "react-icons/fa";

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
} from "chart.js";

import { Bar, Pie } from "react-chartjs-2";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend
);

function Dashboard() {

  const [stats, setStats] = useState({
  file_events: 0,
  process_events: 0,
  system_events: 0,
  network_events: 0,
  usb_events: 0,
  log_events: 0,

  evidence: 0,
  alerts: 0,

  cpu_usage: 0,
  ram_usage: 0,
  disk_usage: 0,

  latest_event: "No Activity",
  });

  useEffect(() => {
    let isMounted = true;
    let timerId = null;
    let isFetching = false;

    async function fetchStats() {
      if (isFetching) return;
      isFetching = true;
      try {
        const res = await api.get("/dashboard-stats");
        if (isMounted && res.data) {
          setStats(res.data);
        }
      } catch (err) {
        console.error("Dashboard stats error:", err);
      } finally {
        isFetching = false;
        if (isMounted) {
          timerId = setTimeout(fetchStats, 5000);
        }
      }
    }

    fetchStats();

    return () => {
      isMounted = false;
      if (timerId) clearTimeout(timerId);
    };
  }, []);

  const barData = {
    labels: ["Files", "Processes", "System", "Network", "USB", "Logs"],
    datasets: [{
      label: "Events",
      data: [
        stats.file_events,
        stats.process_events,
        stats.system_events,
        stats.network_events,
        stats.usb_events,
        stats.log_events,
      ],
      backgroundColor: [
        "#2563eb",
        "#0ea5e9",
        "#16a34a",
        "#ea580c",
        "#9333ea",
        "#dc2626",
      ]
    }]
  };

  const pieData = {
    labels: [
      "Files",
      "Processes",
      "System",
      "Network",
      "USB",
      "Logs",
    ],
    datasets: [{
      data: [
        stats.file_events,
        stats.process_events,
        stats.system_events,
        stats.network_events,
        stats.usb_events,
        stats.log_events,
      ],
      backgroundColor: [
        "#2563eb",
        "#0ea5e9",
        "#16a34a",
        "#ea580c",
        "#9333ea",
        "#dc2626",
      ]
    }]
  };


  return (

    <div className="dashboard">

      <div className="dashboard-header">

        <div>

          <h1>🛡 Digital Forensic Readiness Framework</h1>

<p>
Real-Time Evidence Collection, Monitoring and Investigation Dashboard
</p>

        </div>

        <div className="system-status">

          <div className="status-online">

            🟢 Monitoring Active

          </div>

          <p>

            {new Date().toLocaleString()}

          </p>

        </div>

      </div>

      <div className="stats-grid">

        <StatCard
          title="File Events"
          value={stats.file_events}
          icon={<FaFolder />}
          color="#2563eb"
        />

        <StatCard
          title="Process Events"
          value={stats.process_events}
          icon={<FaMicrochip />}
          color="#0ea5e9"
        />


        <StatCard
          title="System Events"
          value={stats.system_events}
          icon={<FaDesktop />}
          color="#16a34a"
        />

        <StatCard
          title="Network Events"
          value={stats.network_events}
          icon={<FaNetworkWired />}
          color="#ea580c"
        />

        <StatCard
          title="USB Events"
          value={stats.usb_events}
          icon={<FaUsb />}
          color="#9333ea"
        />

        <StatCard
          title="Log Events"
          value={stats.log_events}
          icon={<FaFileAlt />}
          color="#dc2626"
        />

        <StatCard
          title="Evidence"
          value={stats.evidence}
          icon={<FaFingerprint />}
          color="#0891b2"
        />

        <StatCard
          title="CPU Usage"
          value={`${stats.cpu_usage}%`}
          icon={<FaDesktop />}
          color="#22c55e"
        />
        <StatCard
         title="RAM Usage"
         value={`${stats.ram_usage}%`}
         icon={<FaServer />}
         color="#f59e0b"
        />
        <StatCard
         title="Disk Usage"
         value={`${stats.disk_usage}%`}
         icon={<FaHdd />}
         color="#9333ea"
        />  
      </div>

      <div className="chart-grid">

        <div className="chart-card">

          <h2>📊 Event Statistics</h2>

          <Bar data={barData} />

        </div>

        <div className="chart-card">

          <h2>🥧 Distribution</h2>

          <Pie data={pieData} />

        </div>

      </div>
      <div className="system-health">

  <h2>
    <FaHeartbeat /> System Health
  </h2>

  <div className="health-item">
    <span>CPU Usage</span>
    <progress value={stats.cpu_usage} max="100"></progress>
    <strong>{stats.cpu_usage}%</strong>
  </div>

  <div className="health-item">
    <span>RAM Usage</span>
    <progress value={stats.ram_usage} max="100"></progress>
    <strong>{stats.ram_usage}%</strong>
  </div>

  <div className="health-item">
    <span>Disk Usage</span>
    <progress value={stats.disk_usage} max="100"></progress>
    <strong>{stats.disk_usage}%</strong>
  </div>

</div>
<div className="latest-event">

    <h2>
        <FaBell />
        Latest Activity
    </h2>

    <h3>{stats.latest_event}</h3>

    <p>

        Updated

        {new Date().toLocaleTimeString()}

    </p>

</div>
      <div className="bottom-grid">

        <div className="bottom-card">

          <RecentActivity />

        </div>

        <div className="bottom-card">

          <AlertPanel />

        </div>

      </div>

    </div>

  );

}

export default Dashboard;