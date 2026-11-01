import { useEffect, useState, useCallback, useRef } from "react";
import api from "../services/api";
import DataTable from "../components/DataTable";
import { FaNetworkWired, FaGlobeAmericas, FaShieldAlt } from "react-icons/fa";

function NetworkEvents() {
  const [connections, setConnections] = useState([]);
  const [loading, setLoading] = useState(true);
  const isFetchingRef = useRef(false);

  const fetchConnections = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    try {
      const res = await api.get("/network-events");
      if (Array.isArray(res.data)) {
        setConnections(res.data);
      }
    } catch (err) {
      console.error("Network events fetch error:", err);
    } finally {
      isFetchingRef.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    let timerId = null;

    const poll = async () => {
      await fetchConnections();
      if (isMounted) {
        timerId = setTimeout(poll, 4000);
      }
    };

    poll();

    return () => {
      isMounted = false;
      if (timerId) clearTimeout(timerId);
    };
  }, [fetchConnections]);

  const highRiskSockets = connections.filter((c) => (c.risk || "").toLowerCase() === "high").length;
  const externalConnections = connections.filter(
    (c) => c.remote_ip && !c.remote_ip.startsWith("127.") && c.remote_ip !== "0.0.0.0" && c.remote_ip !== "::1"
  ).length;

  const columns = [
    "PID",
    "Process",
    "Local Socket",
    "Remote Socket",
    "Protocol",
    "Status",
    "Risk",
  ];

  const rows = connections.map((conn) => ({
    PID: conn.pid ?? "-",
    Process: conn.process || "System",
    "Local Socket": conn.local_ip ? `${conn.local_ip}` : "-",
    "Remote Socket": conn.remote_ip ? `${conn.remote_ip}:${conn.remote_port || ""}` : "LISTENING",
    Protocol: conn.protocol || "TCP",
    Status: conn.status || "ESTABLISHED",
    Risk: conn.risk || "Low",
  }));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* Network Telemetry Summary */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px" }}>
        <div className="soc-stat-card">
          <div className="soc-stat-header">
            <span className="soc-stat-label">Active Sockets</span>
            <div className="soc-stat-icon-box cyan"><FaNetworkWired /></div>
          </div>
          <div className="soc-stat-value">{connections.length}</div>
          <div className="soc-stat-footer">Tracked IP Connections</div>
        </div>

        <div className="soc-stat-card">
          <div className="soc-stat-header">
            <span className="soc-stat-label">External Endpoints</span>
            <div className="soc-stat-icon-box emerald"><FaGlobeAmericas /></div>
          </div>
          <div className="soc-stat-value">{externalConnections}</div>
          <div className="soc-stat-footer">Non-Loopback Connections</div>
        </div>

        <div className="soc-stat-card">
          <div className="soc-stat-header">
            <span className="soc-stat-label">High Risk Connections</span>
            <div className="soc-stat-icon-box rose"><FaShieldAlt /></div>
          </div>
          <div className="soc-stat-value" style={{ color: highRiskSockets > 0 ? "var(--sev-high)" : "var(--sev-low)" }}>
            {highRiskSockets}
          </div>
          <div className="soc-stat-footer">Unusual Port / Remote IP</div>
        </div>
      </div>

      <DataTable
        title="🌐 Network Socket Connections & Traffic"
        columns={columns}
        data={rows}
        loading={loading && connections.length === 0}
        onRefresh={fetchConnections}
      />
    </div>
  );
}

export default NetworkEvents;
