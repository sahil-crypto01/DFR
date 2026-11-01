import { useEffect, useState, useMemo } from "react";
import api from "../services/api";
import "../styles/dashboard.css";

import StatCard from "../components/StatCard";
import ForensicReadinessPosture from "../components/ForensicReadinessPosture";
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
  FaHeartbeat,
  FaChartPie,
  FaChartBar,
  FaSyncAlt,
  FaServer,
  FaShieldAlt,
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

import { Bar, Doughnut } from "react-chartjs-2";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend
);

function getHealthTone(percent) {
  if (percent >= 90) return "critical";
  if (percent >= 75) return "warning";
  return "low";
}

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
    last_event_time: "",
    hostname: "DESKTOP-FORENSIC",
    operating_system: "Windows 11",
    uptime: "Live",
    user: "Administrator",
    severity_counts: { critical: 0, high: 0, medium: 0, low: 0 },
  });

  const [isConnected, setIsConnected] = useState(true);
  const [lastSyncTime, setLastSyncTime] = useState(new Date());
  const [loading, setLoading] = useState(true);

  // Non-overlapping poll
  useEffect(() => {
    let isMounted = true;
    let timerId = null;
    let isFetching = false;

    async function fetchDashboardStats() {
      if (isFetching) return;
      isFetching = true;

      try {
        const res = await api.get("/dashboard-stats");
        if (isMounted && res.data) {
          setStats(res.data);
          setIsConnected(true);
          setLastSyncTime(new Date());
        }
      } catch (err) {
        console.error("Dashboard stats sync error:", err);
        if (isMounted) setIsConnected(false);
      } finally {
        isFetching = false;
        if (isMounted) {
          setLoading(false);
          timerId = setTimeout(fetchDashboardStats, 5000);
        }
      }
    }

    fetchDashboardStats();

    return () => {
      isMounted = false;
      if (timerId) clearTimeout(timerId);
    };
  }, []);

  // Manual Refresh
  const handleManualRefresh = async () => {
    try {
      setLoading(true);
      const res = await api.get("/dashboard-stats");
      if (res.data) {
        setStats(res.data);
        setIsConnected(true);
        setLastSyncTime(new Date());
      }
    } catch (e) {
      setIsConnected(false);
    } finally {
      setLoading(false);
    }
  };

  // Chart: Event Distribution by Category
  const eventDistributionData = useMemo(() => {
    return {
      labels: ["Files", "Processes", "System", "Network", "USB", "Logs"],
      datasets: [
        {
          data: [
            stats.file_events,
            stats.process_events,
            stats.system_events,
            stats.network_events,
            stats.usb_events,
            stats.log_events,
          ],
          backgroundColor: [
            "#38bdf8", // File Cyan
            "#6366f1", // Process Indigo
            "#10b981", // System Emerald
            "#f59e0b", // Network Amber
            "#a855f7", // USB Purple
            "#ef4444", // Log Rose
          ],
          borderColor: "#111a2e",
          borderWidth: 2,
        },
      ],
    };
  }, [stats]);

  // Chart: Threat Risk Breakdown
  const threatSeverityData = useMemo(() => {
    const s = stats.severity_counts || {};
    return {
      labels: ["Critical", "High", "Medium", "Low"],
      datasets: [
        {
          label: "Threat Count",
          data: [s.critical || 0, s.high || 0, s.medium || 0, s.low || 0],
          backgroundColor: ["#ef4444", "#f97316", "#eab308", "#10b981"],
          borderRadius: 4,
        },
      ],
    };
  }, [stats]);

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: "bottom",
        labels: {
          color: "#94a3b8",
          font: { family: "JetBrains Mono", size: 11 },
          boxWidth: 12,
        },
      },
      tooltip: {
        backgroundColor: "#0d131f",
        titleColor: "#f8fafc",
        bodyColor: "#94a3b8",
        borderColor: "#1e293b",
        borderWidth: 1,
      },
    },
    scales: {
      x: {
        ticks: { color: "#64748b", font: { family: "JetBrains Mono", size: 10 } },
        grid: { color: "rgba(255, 255, 255, 0.04)" },
      },
      y: {
        ticks: { color: "#64748b", font: { family: "JetBrains Mono", size: 10 } },
        grid: { color: "rgba(255, 255, 255, 0.04)" },
      },
    },
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: "68%",
    plugins: {
      legend: {
        position: "right",
        labels: {
          color: "#94a3b8",
          font: { family: "JetBrains Mono", size: 11 },
          boxWidth: 12,
        },
      },
      tooltip: {
        backgroundColor: "#0d131f",
        titleColor: "#f8fafc",
        bodyColor: "#94a3b8",
        borderColor: "#1e293b",
        borderWidth: 1,
      },
    },
  };

  return (
    <div className="soc-dashboard">
      {/* Dashboard Forensic Header */}
      <div className="soc-page-header">
        <div className="soc-page-header-title">
          <h1>
            <FaShieldAlt style={{ color: "var(--accent-cyan)" }} />
            DIGITAL FORENSIC INVESTIGATION DASHBOARD
          </h1>
          <p>
            ISO/IEC 27037 Forensic Readiness, Live Artifact Ingestion & Evidence Preservation
          </p>
        </div>

        <div className="soc-page-header-actions">
          <div className="soc-live-pulse">
            <span className="dot"></span>
            <span>{isConnected ? "TELEMETRY LIVE" : "TELEMETRY DEGRADED"}</span>
          </div>

          <button
            className="btn-soc-secondary"
            onClick={handleManualRefresh}
            title="Manual Sync"
          >
            <FaSyncAlt style={{ animation: loading ? "spin 1s linear infinite" : "none" }} />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* Section A: Security Overview StatCards (8 Metrics) */}
      <section className="soc-overview-grid">
        <StatCard
          title="File Events"
          value={stats.file_events}
          icon={<FaFolder />}
          color="var(--accent-cyan)"
          to="/file-events"
          status="MONITORED"
        />

        <StatCard
          title="Process Events"
          value={stats.process_events}
          icon={<FaMicrochip />}
          color="var(--accent-indigo)"
          to="/process-monitor"
          status="WATCHING"
        />

        <StatCard
          title="System Events"
          value={stats.system_events}
          icon={<FaDesktop />}
          color="var(--sev-low)"
          to="/system-events"
          status="CAPTURING"
        />

        <StatCard
          title="Network Sockets"
          value={stats.network_events}
          icon={<FaNetworkWired />}
          color="var(--sev-medium)"
          to="/network-events"
          status="PROBING"
        />

        <StatCard
          title="USB Access"
          value={stats.usb_events}
          icon={<FaUsb />}
          color="var(--accent-purple)"
          to="/usb-events"
          status="INTERCEPT"
        />

        <StatCard
          title="Syslog Records"
          value={stats.log_events}
          icon={<FaFileAlt />}
          color="var(--sev-critical)"
          to="/log-events"
          status="INGESTED"
        />

        <StatCard
          title="Evidence Hashes"
          value={stats.evidence}
          icon={<FaFingerprint />}
          color="#38bdf8"
          to="/evidence"
          status="AUTHENTIC"
        />

        <StatCard
          title="Forensic Alerts"
          value={stats.alerts}
          icon={<FaBell />}
          color="#f43f5e"
          to="/network-events"
          status="EVALUATED"
        />
      </section>

      {/* Section B: Forensic Readiness Posture & Live Session Controls */}
      <ForensicReadinessPosture
        stats={stats}
        isConnected={isConnected}
        lastSyncTime={lastSyncTime}
        onSessionChanged={handleManualRefresh}
      />

      {/* Section C: Real-Time Event Feed (Left) & Threat Alerts (Right) */}
      <div className="soc-grid-2col">
        {/* Left: Real-Time Forensic Event Timeline */}
        <div className="soc-panel">
          <div className="soc-panel-header">
            <span className="soc-panel-title">
              <FaShieldAlt style={{ color: "var(--accent-cyan)" }} />
              REAL-TIME FORENSIC EVENT TIMELINE
            </span>
            <span className="soc-table-count-badge">LIVE STREAM</span>
          </div>
          <RecentActivity />
        </div>

        {/* Right: Threat & Incident Alerts Feed */}
        <div className="soc-panel">
          <div className="soc-panel-header">
            <span className="soc-panel-title">
              <FaBell style={{ color: "var(--sev-critical)" }} />
              CRITICAL FORENSIC QUEUE
            </span>
            <span className="badge-severity badge-high">PRIORITY</span>
          </div>
          <AlertPanel />
        </div>
      </div>

      {/* Section D: Security Analytics Visualizations */}
      <div className="soc-grid-2col">
        {/* Event Category Breakdown (Doughnut) */}
        <div className="soc-panel">
          <div className="soc-panel-header">
            <span className="soc-panel-title">
              <FaChartPie style={{ color: "var(--accent-cyan)" }} />
              FORENSIC TELEMETRY BY CATEGORY
            </span>
            <span className="soc-table-count-badge">DISTRIBUTION</span>
          </div>
          <div style={{ height: "260px", position: "relative" }}>
            <Doughnut data={eventDistributionData} options={doughnutOptions} />
          </div>
        </div>

        {/* Threat Level Distribution (Bar) */}
        <div className="soc-panel">
          <div className="soc-panel-header">
            <span className="soc-panel-title">
              <FaChartBar style={{ color: "var(--sev-high)" }} />
              FORENSIC ANOMALY SEVERITY
            </span>
            <span className="soc-table-count-badge">INCIDENT RISK</span>
          </div>
          <div style={{ height: "260px", position: "relative" }}>
            <Bar data={threatSeverityData} options={chartOptions} />
          </div>
        </div>
      </div>

      {/* Section E: System Health Telemetry */}
      <div className="soc-panel">
        <div className="soc-panel-header">
          <span className="soc-panel-title">
            <FaHeartbeat style={{ color: "var(--sev-low)" }} />
            HOST TELEMETRY & RESOURCE UTILIZATION
          </span>
          <span className="soc-live-pulse">
            <span className="dot"></span>
            <span>HEALTH NOMINAL</span>
          </span>
        </div>

        {/* Resource Gauges */}
        <div className="soc-health-grid">
          {/* CPU */}
          <div className="soc-gauge-card">
            <div className="soc-gauge-header">
              <span>CPU UTILIZATION</span>
              <span className={`badge-severity badge-${getHealthTone(stats.cpu_usage)}`}>
                {stats.cpu_usage}%
              </span>
            </div>
            <div className="soc-gauge-value">{stats.cpu_usage}%</div>
            <div className="soc-progress-track">
              <div
                className={`soc-progress-bar ${getHealthTone(stats.cpu_usage)}`}
                style={{ width: `${Math.min(100, Math.max(0, stats.cpu_usage))}%` }}
              ></div>
            </div>
          </div>

          {/* RAM */}
          <div className="soc-gauge-card">
            <div className="soc-gauge-header">
              <span>RAM CONSUMPTION</span>
              <span className={`badge-severity badge-${getHealthTone(stats.ram_usage)}`}>
                {stats.ram_usage}%
              </span>
            </div>
            <div className="soc-gauge-value">{stats.ram_usage}%</div>
            <div className="soc-progress-track">
              <div
                className={`soc-progress-bar ${getHealthTone(stats.ram_usage)}`}
                style={{ width: `${Math.min(100, Math.max(0, stats.ram_usage))}%` }}
              ></div>
            </div>
          </div>

          {/* Disk */}
          <div className="soc-gauge-card">
            <div className="soc-gauge-header">
              <span>PRIMARY STORAGE</span>
              <span className={`badge-severity badge-${getHealthTone(stats.disk_usage)}`}>
                {stats.disk_usage}%
              </span>
            </div>
            <div className="soc-gauge-value">{stats.disk_usage}%</div>
            <div className="soc-progress-track">
              <div
                className={`soc-progress-bar ${getHealthTone(stats.disk_usage)}`}
                style={{ width: `${Math.min(100, Math.max(0, stats.disk_usage))}%` }}
              ></div>
            </div>
          </div>
        </div>

        {/* Host Identity Details Strip */}
        <div className="soc-host-strip">
          <div className="soc-host-item">
            <span className="soc-host-key">HOSTNAME:</span>
            <span className="soc-host-val">{stats.hostname || "DESKTOP-FORENSIC"}</span>
          </div>

          <div className="soc-host-item">
            <span className="soc-host-key">OS PLATFORM:</span>
            <span className="soc-host-val">{stats.operating_system || "Windows 11"}</span>
          </div>

          <div className="soc-host-item">
            <span className="soc-host-key">UPTIME:</span>
            <span className="soc-host-val">{stats.uptime || "Live"}</span>
          </div>

          <div className="soc-host-item">
            <span className="soc-host-key">INVESTIGATOR:</span>
            <span className="soc-host-val">{stats.user || "Administrator"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
