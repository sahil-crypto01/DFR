import { useEffect, useState, useCallback, useRef } from "react";
import api from "../services/api";
import DataTable from "../components/DataTable";
import { FaMicrochip, FaExclamationTriangle, FaCheckCircle, FaMemory } from "react-icons/fa";

function ProcessMonitor() {
  const [processes, setProcesses] = useState([]);
  const [loading, setLoading] = useState(true);
  const isFetchingRef = useRef(false);

  const fetchProcesses = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    try {
      const res = await api.get("/process-events");
      if (Array.isArray(res.data)) {
        setProcesses(res.data);
      }
    } catch (err) {
      console.error("Process fetch error:", err);
    } finally {
      isFetchingRef.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    let timerId = null;

    const poll = async () => {
      await fetchProcesses();
      if (isMounted) {
        timerId = setTimeout(poll, 4000);
      }
    };

    poll();

    return () => {
      isMounted = false;
      if (timerId) clearTimeout(timerId);
    };
  }, [fetchProcesses]);

  const highRiskCount = processes.filter((p) => (p.risk || "").toLowerCase() === "high").length;
  const avgCpu = processes.length
    ? (processes.reduce((acc, p) => acc + (parseFloat(p.cpu_usage) || 0), 0) / processes.length).toFixed(1)
    : 0;

  const columns = [
    "PID",
    "Process Name",
    "CPU Usage",
    "Memory (MB)",
    "Status",
    "Risk",
  ];

  const rows = processes.map((p) => ({
    PID: p.pid ?? "-",
    "Process Name": p.name || "Unknown",
    "CPU Usage": p.cpu_usage !== undefined ? `${p.cpu_usage}%` : "-",
    "Memory (MB)": p.memory_mb !== undefined ? `${p.memory_mb} MB` : "-",
    Status: p.status || "RUNNING",
    Risk: p.risk || "Low",
  }));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* Quick Process Telemetry Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px" }}>
        <div className="soc-stat-card">
          <div className="soc-stat-header">
            <span className="soc-stat-label">Active Processes</span>
            <div className="soc-stat-icon-box cyan"><FaMicrochip /></div>
          </div>
          <div className="soc-stat-value">{processes.length}</div>
          <div className="soc-stat-footer">Host Process Table</div>
        </div>

        <div className="soc-stat-card">
          <div className="soc-stat-header">
            <span className="soc-stat-label">High Risk Processes</span>
            <div className="soc-stat-icon-box rose"><FaExclamationTriangle /></div>
          </div>
          <div className="soc-stat-value" style={{ color: highRiskCount > 0 ? "var(--sev-high)" : "var(--sev-low)" }}>
            {highRiskCount}
          </div>
          <div className="soc-stat-footer">Heuristic Risk Flagged</div>
        </div>

        <div className="soc-stat-card">
          <div className="soc-stat-header">
            <span className="soc-stat-label">Mean CPU per Process</span>
            <div className="soc-stat-icon-box amber"><FaMemory /></div>
          </div>
          <div className="soc-stat-value">{avgCpu}%</div>
          <div className="soc-stat-footer">Resource Footprint</div>
        </div>
      </div>

      <DataTable
        title="⚡ Host Process Telemetry & Heuristics"
        columns={columns}
        data={rows}
        loading={loading && processes.length === 0}
        onRefresh={fetchProcesses}
      />
    </div>
  );
}

export default ProcessMonitor;
