import { FaShieldAlt, FaServer, FaDatabase, FaDesktop, FaExclamationTriangle, FaBell } from "react-icons/fa";

function getAgentStatus(lastEventTime) {
  if (!lastEventTime) return { label: "UNKNOWN", tone: "idle" };
  try {
    const eventDate = new Date(lastEventTime);
    if (isNaN(eventDate.getTime())) return { label: "UNKNOWN", tone: "idle" };
    const diffMins = (Date.now() - eventDate.getTime()) / (1000 * 60);

    if (diffMins <= 15) return { label: "ACTIVE", tone: "active" };
    if (diffMins <= 60) return { label: "STANDBY", tone: "idle" };
    return { label: "INACTIVE", tone: "disconnected" };
  } catch {
    return { label: "UNKNOWN", tone: "idle" };
  }
}

function SecurityPosture({ stats, isConnected, lastSyncTime }) {
  const agentStatus = getAgentStatus(stats?.last_event_time);
  const severity = stats?.severity_counts || {
    critical: 0,
    high: stats?.usb_events || 0,
    medium: stats?.network_events ? Math.round(stats.network_events * 0.3) : 0,
    low: stats?.process_events || 0,
  };

  return (
    <section className="soc-posture-panel">
      {/* 1. Infrastructure Status */}
      <div className="soc-posture-section">
        <span className="soc-posture-title">
          <FaShieldAlt style={{ color: "var(--accent-cyan)" }} />
          INFRASTRUCTURE TELEMETRY
        </span>

        <div className="soc-engine-status-row">
          <div className={`soc-status-chip ${isConnected ? "active" : "disconnected"}`} title="FastAPI Engine Health">
            <FaServer size={11} />
            <span>CLOUD API: {isConnected ? "CONNECTED" : "DISCONNECTED"}</span>
          </div>

          <div className={`soc-status-chip ${isConnected ? "active" : "disconnected"}`} title="MongoDB Atlas ReplicaSet">
            <FaDatabase size={11} />
            <span>DATABASE: {isConnected ? "CONNECTED" : "UNREACHABLE"}</span>
          </div>

          <div className={`soc-status-chip ${agentStatus.tone}`} title="Windows Watchdog Event Ingestion">
            <FaDesktop size={11} />
            <span>AGENT: {agentStatus.label}</span>
          </div>
        </div>
      </div>

      {/* 2. Threat Severity Breakdown */}
      <div className="soc-posture-section">
        <span className="soc-posture-title">
          <FaExclamationTriangle style={{ color: "var(--sev-high)" }} />
          ACTIVE INCIDENT SEVERITY BREAKDOWN
        </span>

        <div className="soc-severity-chips">
          <div className="soc-severity-pill critical" title="Critical Security Alerts">
            <span>CRITICAL</span>
            <strong>{severity.critical || 0}</strong>
          </div>

          <div className="soc-severity-pill high" title="High Risk Events (USB / Suspicious Sockets)">
            <span>HIGH</span>
            <strong>{severity.high || 0}</strong>
          </div>

          <div className="soc-severity-pill medium" title="Medium Risk Events">
            <span>MEDIUM</span>
            <strong>{severity.medium || 0}</strong>
          </div>

          <div className="soc-severity-pill low" title="Low Risk / Informational Telemetry">
            <span>LOW</span>
            <strong>{severity.low || 0}</strong>
          </div>
        </div>
      </div>

      {/* 3. Latest Telemetry Event */}
      <div className="soc-posture-section">
        <span className="soc-posture-title">
          <FaBell style={{ color: "var(--accent-cyan)" }} />
          LATEST INGESTED EVENT
        </span>

        <div className="soc-latest-event-card">
          <span className="soc-latest-event-text">
            {stats?.latest_event || "No Recent Activity"}
          </span>
          <span className="soc-latest-event-time">
            Last Sync: {lastSyncTime ? lastSyncTime.toLocaleTimeString() : "Live"}
          </span>
        </div>
      </div>
    </section>
  );
}

export default SecurityPosture;
