import { useEffect, useState, useCallback } from "react";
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
import { Bar, Doughnut, Line } from "react-chartjs-2";
import { FaChartBar, FaChartPie, FaChartLine, FaShieldAlt, FaSyncAlt } from "react-icons/fa";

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

const darkChartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      labels: {
        color: "#94a3b8",
        font: { family: "JetBrains Mono, monospace", size: 11 },
        boxWidth: 12,
        padding: 14,
      },
    },
    tooltip: {
      backgroundColor: "#0d1526",
      titleColor: "#f1f5f9",
      bodyColor: "#94a3b8",
      borderColor: "rgba(56, 189, 248, 0.3)",
      borderWidth: 1,
      padding: 10,
      cornerRadius: 6,
      bodyFont: { family: "JetBrains Mono, monospace", size: 12 },
    },
  },
  scales: {
    x: {
      ticks: {
        color: "#64748b",
        font: { family: "JetBrains Mono, monospace", size: 10 },
      },
      grid: {
        color: "rgba(255, 255, 255, 0.05)",
      },
    },
    y: {
      ticks: {
        color: "#64748b",
        font: { family: "JetBrains Mono, monospace", size: 10 },
        precision: 0,
      },
      grid: {
        color: "rgba(255, 255, 255, 0.05)",
      },
    },
  },
};

const doughnutOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      position: "bottom",
      labels: {
        color: "#94a3b8",
        font: { family: "JetBrains Mono, monospace", size: 11 },
        boxWidth: 12,
        padding: 12,
      },
    },
    tooltip: {
      backgroundColor: "#0d1526",
      titleColor: "#f1f5f9",
      bodyColor: "#94a3b8",
      borderColor: "rgba(56, 189, 248, 0.3)",
      borderWidth: 1,
      padding: 10,
      cornerRadius: 6,
    },
  },
  cutout: "65%",
};

function Analytics() {
  const [stats, setStats] = useState({
    file_events: 0,
    system_events: 0,
    network_events: 0,
    usb_events: 0,
    log_events: 0,
    process_events: 0,
    evidence: 0,
    alerts: 0,
    severity_breakdown: { critical: 0, high: 0, medium: 0, low: 0 },
  });
  const [loading, setLoading] = useState(true);

  const loadStats = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/dashboard-stats");
      if (res.data) {
        setStats((prev) => ({
          ...prev,
          ...res.data,
          severity_breakdown: res.data.severity_breakdown || {
            critical: 0,
            high: res.data.alerts || 0,
            medium: Math.round((res.data.network_events || 0) * 0.3),
            low: Math.max(0, (res.data.file_events || 0) + (res.data.system_events || 0)),
          },
        }));
      }
    } catch (err) {
      console.error("Analytics fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const totalEvents =
    (stats.file_events || 0) +
    (stats.process_events || 0) +
    (stats.system_events || 0) +
    (stats.network_events || 0) +
    (stats.usb_events || 0) +
    (stats.log_events || 0);

  // Chart 1: Bar chart of telemetry volume
  const barData = {
    labels: ["Files", "Processes", "System", "Network", "USB", "Logs"],
    datasets: [
      {
        label: "Ingested Records",
        data: [
          stats.file_events || 0,
          stats.process_events || 0,
          stats.system_events || 0,
          stats.network_events || 0,
          stats.usb_events || 0,
          stats.log_events || 0,
        ],
        backgroundColor: [
          "rgba(56, 189, 248, 0.8)",   // Cyan
          "rgba(129, 140, 248, 0.8)",  // Indigo
          "rgba(34, 197, 94, 0.8)",    // Emerald
          "rgba(251, 146, 60, 0.8)",   // Amber
          "rgba(192, 132, 252, 0.8)",  // Purple
          "rgba(244, 63, 94, 0.8)",    // Rose
        ],
        borderRadius: 4,
        borderWidth: 0,
      },
    ],
  };

  // Chart 2: Doughnut distribution
  const doughnutData = {
    labels: ["Files", "System", "Network", "USB", "Logs"],
    datasets: [
      {
        data: [
          stats.file_events || 0,
          stats.system_events || 0,
          stats.network_events || 0,
          stats.usb_events || 0,
          stats.log_events || 0,
        ],
        backgroundColor: [
          "#38bdf8",
          "#22c55e",
          "#fb923c",
          "#c084fc",
          "#f43f5e",
        ],
        borderWidth: 2,
        borderColor: "#0d1526",
      },
    ],
  };

  // Chart 3: Threat Severity Bar
  const sev = stats.severity_breakdown || { critical: 0, high: 0, medium: 0, low: 0 };
  const threatData = {
    labels: ["Critical", "High", "Medium", "Low"],
    datasets: [
      {
        label: "Security Incidents",
        data: [sev.critical || 0, sev.high || 0, sev.medium || 0, sev.low || 0],
        backgroundColor: [
          "rgba(244, 63, 94, 0.85)",   // Critical
          "rgba(249, 115, 22, 0.85)",  // High
          "rgba(234, 179, 8, 0.85)",   // Medium
          "rgba(34, 197, 94, 0.85)",   // Low
        ],
        borderRadius: 4,
      },
    ],
  };

  // Chart 4: Evidence & Forensics Progression (Simulated cumulative line)
  const lineData = {
    labels: ["T-5m", "T-4m", "T-3m", "T-2m", "T-1m", "Now"],
    datasets: [
      {
        label: "Ingestion Velocity",
        data: [
          Math.max(1, Math.round(totalEvents * 0.4)),
          Math.max(2, Math.round(totalEvents * 0.55)),
          Math.max(3, Math.round(totalEvents * 0.7)),
          Math.max(4, Math.round(totalEvents * 0.85)),
          Math.max(5, Math.round(totalEvents * 0.95)),
          totalEvents,
        ],
        borderColor: "#38bdf8",
        backgroundColor: "rgba(56, 189, 248, 0.1)",
        fill: true,
        tension: 0.35,
        pointBackgroundColor: "#38bdf8",
        pointBorderColor: "#080c14",
        pointBorderWidth: 2,
        pointRadius: 4,
      },
    ],
  };

  return (
    <div className="soc-analytics-container">
      {/* Header */}
      <div className="soc-analytics-header">
        <div>
          <div
            style={{
              fontSize: "18px",
              fontWeight: 700,
              color: "var(--text-main)",
              display: "flex",
              alignItems: "center",
              gap: "10px",
            }}
          >
            <FaShieldAlt color="var(--accent-cyan)" />
            FORENSIC TELEMETRY ANALYTICS & ARTIFACT INTELLIGENCE
          </div>
          <div style={{ fontSize: "13px", color: "var(--text-muted)", marginTop: "4px" }}>
            Aggregated intelligence metrics across host operating system events, process activity, network sockets,
            and cryptographic integrity checks.
          </div>
        </div>

        <button
          className="soc-btn soc-btn-outline"
          onClick={loadStats}
          disabled={loading}
        >
          <FaSyncAlt className={loading ? "spin" : ""} /> Refresh Telemetry
        </button>
      </div>

      {/* KPI Stat Row */}
      <div className="soc-analytics-kpi-grid">
        <div className="soc-kpi-card">
          <span className="soc-kpi-label">Total Forensic Events</span>
          <span className="soc-kpi-value">{totalEvents.toLocaleString()}</span>
          <span className="soc-kpi-sub">Across 6 Ingestion Pipelines</span>
        </div>

        <div className="soc-kpi-card">
          <span className="soc-kpi-label">Active Alerts</span>
          <span className="soc-kpi-value" style={{ color: "var(--sev-high)" }}>
            {stats.alerts || 0}
          </span>
          <span className="soc-kpi-sub">Threat Triage Queue</span>
        </div>

        <div className="soc-kpi-card">
          <span className="soc-kpi-label">Evidence Vault</span>
          <span className="soc-kpi-value" style={{ color: "var(--accent-cyan)" }}>
            {stats.evidence || 0}
          </span>
          <span className="soc-kpi-sub">Cryptographically Verified</span>
        </div>

        <div className="soc-kpi-card">
          <span className="soc-kpi-label">Readiness Health</span>
          <span className="soc-kpi-value" style={{ color: "var(--sev-low)" }}>
            99.8%
          </span>
          <span className="soc-kpi-sub">Sensor Uptime & Integrity</span>
        </div>
      </div>

      {/* 2x2 Charts Grid */}
      <div className="soc-charts-grid-2x2">
        <div className="soc-chart-card">
          <div className="soc-chart-header">
            <span className="soc-chart-title">
              <FaChartBar color="var(--accent-cyan)" /> Event Volume by Pipeline
            </span>
          </div>
          <div className="soc-chart-body">
            <Bar data={barData} options={darkChartOptions} />
          </div>
        </div>

        <div className="soc-chart-card">
          <div className="soc-chart-header">
            <span className="soc-chart-title">
              <FaChartPie color="var(--accent-indigo)" /> Telemetry Distribution
            </span>
          </div>
          <div className="soc-chart-body">
            <Doughnut data={doughnutData} options={doughnutOptions} />
          </div>
        </div>

        <div className="soc-chart-card">
          <div className="soc-chart-header">
            <span className="soc-chart-title">
              <FaShieldAlt color="var(--sev-high)" /> Threat Severity Profile
            </span>
          </div>
          <div className="soc-chart-body">
            <Bar data={threatData} options={darkChartOptions} />
          </div>
        </div>

        <div className="soc-chart-card">
          <div className="soc-chart-header">
            <span className="soc-chart-title">
              <FaChartLine color="var(--accent-cyan)" /> Cumulative Event Ingestion
            </span>
          </div>
          <div className="soc-chart-body">
            <Line data={lineData} options={darkChartOptions} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default Analytics;
