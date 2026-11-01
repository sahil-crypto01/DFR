import { useEffect, useState, useCallback, useRef } from "react";
import api from "../services/api";
import DataTable from "../components/DataTable";
import { FaServer, FaMicrochip, FaMemory, FaHdd } from "react-icons/fa";

function formatTimestamp(ts) {
  if (!ts) return "-";
  try {
    const raw = String(ts).trim();
    let d = raw.includes("T") && !raw.includes("Z") && !raw.includes("+") ? new Date(raw + "Z") : new Date(raw);
    return isNaN(d.getTime()) ? raw : d.toLocaleString();
  } catch {
    return String(ts);
  }
}

function SystemEvents() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const isFetchingRef = useRef(false);

  const loadEvents = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    try {
      const res = await api.get("/system-events");
      if (Array.isArray(res.data)) {
        setEvents(res.data);
      }
    } catch (err) {
      console.error("System events fetch error:", err);
    } finally {
      isFetchingRef.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    let timerId = null;

    const poll = async () => {
      await loadEvents();
      if (isMounted) {
        timerId = setTimeout(poll, 5000);
      }
    };

    poll();

    return () => {
      isMounted = false;
      if (timerId) clearTimeout(timerId);
    };
  }, [loadEvents]);

  // Latest snapshot metrics
  const latest = events.length > 0 ? events[0] : null;
  const cpuVal = latest ? Math.round(parseFloat(latest.cpu_usage) || 0) : 0;
  const ramVal = latest ? Math.round(parseFloat(latest.ram_usage) || 0) : 0;
  const diskVal = latest ? Math.round(parseFloat(latest.disk_usage) || 0) : 0;

  const columns = [
    "Hostname",
    "User",
    "Operating System",
    "CPU Usage",
    "RAM Usage",
    "Disk Usage",
    "Timestamp",
  ];

  const rows = events.map((item) => ({
    Hostname: item.hostname || "agent-host",
    User: item.user || "SYSTEM",
    "Operating System": item.os || "Windows",
    "CPU Usage": item.cpu_usage !== undefined ? `${item.cpu_usage}%` : "-",
    "RAM Usage": item.ram_usage !== undefined ? `${item.ram_usage}%` : "-",
    "Disk Usage": item.disk_usage !== undefined ? `${item.disk_usage}%` : "-",
    Timestamp: formatTimestamp(item.timestamp),
  }));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* Real-time System Load Gauges */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px" }}>
        <div className="soc-stat-card">
          <div className="soc-stat-header">
            <span className="soc-stat-label">Host Machine</span>
            <div className="soc-stat-icon-box cyan"><FaServer /></div>
          </div>
          <div className="soc-stat-value" style={{ fontSize: "18px" }}>
            {latest?.hostname || "localhost"}
          </div>
          <div className="soc-stat-footer">{latest?.os || "Windows Host OS"}</div>
        </div>

        <div className="soc-stat-card">
          <div className="soc-stat-header">
            <span className="soc-stat-label">CPU Load</span>
            <div className="soc-stat-icon-box amber"><FaMicrochip /></div>
          </div>
          <div className="soc-stat-value">{cpuVal}%</div>
          <div className="soc-health-track" style={{ marginTop: "8px" }}>
            <div className="soc-health-fill" style={{ width: `${Math.min(100, cpuVal)}%`, background: cpuVal > 80 ? "var(--sev-high)" : "var(--accent-cyan)" }} />
          </div>
        </div>

        <div className="soc-stat-card">
          <div className="soc-stat-header">
            <span className="soc-stat-label">RAM Memory Usage</span>
            <div className="soc-stat-icon-box indigo"><FaMemory /></div>
          </div>
          <div className="soc-stat-value">{ramVal}%</div>
          <div className="soc-health-track" style={{ marginTop: "8px" }}>
            <div className="soc-health-fill" style={{ width: `${Math.min(100, ramVal)}%`, background: ramVal > 85 ? "var(--sev-high)" : "var(--accent-indigo)" }} />
          </div>
        </div>

        <div className="soc-stat-card">
          <div className="soc-stat-header">
            <span className="soc-stat-label">Disk Storage</span>
            <div className="soc-stat-icon-box emerald"><FaHdd /></div>
          </div>
          <div className="soc-stat-value">{diskVal}%</div>
          <div className="soc-health-track" style={{ marginTop: "8px" }}>
            <div className="soc-health-fill" style={{ width: `${Math.min(100, diskVal)}%`, background: "var(--sev-low)" }} />
          </div>
        </div>
      </div>

      <DataTable
        title="💻 Host System Performance & Resource Events"
        columns={columns}
        data={rows}
        loading={loading && events.length === 0}
        onRefresh={loadEvents}
      />
    </div>
  );
}

export default SystemEvents;
