import { useEffect, useState, useCallback } from "react";
import api from "../services/api";
import DataTable from "../components/DataTable";
import { FaTerminal, FaExclamationTriangle, FaInfoCircle, FaBug } from "react-icons/fa";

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

function LogEvents() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadEvents = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/log-events");
      if (Array.isArray(res.data)) {
        setEvents(res.data);
      }
    } catch (err) {
      console.error("Log events fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const errorCount = events.filter((e) => ["error", "critical"].includes((e.level || "").toLowerCase())).length;
  const warnCount = events.filter((e) => (e.level || "").toLowerCase() === "warning").length;

  const columns = [
    "Severity",
    "Log Message",
    "Source",
    "Timestamp",
  ];

  const rows = events.map((item) => ({
    Severity: (item.level || "INFO").toUpperCase(),
    "Log Message": item.message || item.log || "-",
    Source: item.source || item.logger || "System",
    Timestamp: formatTimestamp(item.timestamp || item.created_at),
  }));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* Syslog Overview Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px" }}>
        <div className="soc-stat-card">
          <div className="soc-stat-header">
            <span className="soc-stat-label">Total Syslog Entries</span>
            <div className="soc-stat-icon-box cyan"><FaTerminal /></div>
          </div>
          <div className="soc-stat-value">{events.length}</div>
          <div className="soc-stat-footer">Audit & Diagnostic Feed</div>
        </div>

        <div className="soc-stat-card">
          <div className="soc-stat-header">
            <span className="soc-stat-label">Errors / Critical</span>
            <div className="soc-stat-icon-box rose"><FaBug /></div>
          </div>
          <div className="soc-stat-value" style={{ color: errorCount > 0 ? "var(--sev-high)" : "var(--sev-low)" }}>
            {errorCount}
          </div>
          <div className="soc-stat-footer">Requires Investigation</div>
        </div>

        <div className="soc-stat-card">
          <div className="soc-stat-header">
            <span className="soc-stat-label">Warnings</span>
            <div className="soc-stat-icon-box amber"><FaExclamationTriangle /></div>
          </div>
          <div className="soc-stat-value" style={{ color: warnCount > 0 ? "var(--sev-medium)" : "var(--text-main)" }}>
            {warnCount}
          </div>
          <div className="soc-stat-footer">Non-Breaking Anomalies</div>
        </div>
      </div>

      <DataTable
        title="📜 System Audit & Security Syslog"
        columns={columns}
        data={rows}
        loading={loading}
        onRefresh={loadEvents}
      />
    </div>
  );
}

export default LogEvents;
