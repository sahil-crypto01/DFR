import { useState, useEffect } from "react";
import {
  FaShieldAlt,
  FaServer,
  FaDatabase,
  FaDesktop,
  FaExclamationTriangle,
  FaBell,
  FaPlay,
  FaStop,
  FaFingerprint,
  FaTimes,
  FaSpinner,
} from "react-icons/fa";
import api from "../services/api";

function formatDuration(startTimeIso) {
  if (!startTimeIso) return "00:00:00";
  try {
    const start = new Date(startTimeIso).getTime();
    if (isNaN(start)) return "00:00:00";
    const diff = Math.max(0, Math.floor((Date.now() - start) / 1000));
    const hours = Math.floor(diff / 3600);
    const minutes = Math.floor((diff % 3600) / 60);
    const seconds = diff % 60;
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  } catch {
    return "00:00:00";
  }
}

function ForensicReadinessPosture({ stats, isConnected, lastSyncTime, onSessionChanged }) {
  const [showStartModal, setShowStartModal] = useState(false);
  const [caseReference, setCaseReference] = useState("DFIR-CASE-LIVE");
  const [sessionNotes, setSessionNotes] = useState("");
  const [sessionLoading, setSessionLoading] = useState(false);
  const [elapsedDuration, setElapsedDuration] = useState("00:00:00");
  const [errorMsg, setErrorMsg] = useState("");

  const activeSession = stats?.active_session || { active: false, session_id: null };
  const isSessionActive = Boolean(activeSession.active && activeSession.session_id);

  // Live duration timer for active session
  useEffect(() => {
    if (!isSessionActive || !activeSession.start_time) {
      setElapsedDuration("00:00:00");
      return;
    }
    const update = () => {
      setElapsedDuration(formatDuration(activeSession.start_time));
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [isSessionActive, activeSession.start_time]);

  // Agent connection status
  const agentConnected = stats?.agent_status === "Connected";
  const agentTone = agentConnected ? "active" : "disconnected";
  const agentLabel = agentConnected ? "ONLINE" : "OFFLINE";

  const severity = stats?.severity_counts || {
    critical: 0,
    high: stats?.usb_events || 0,
    medium: stats?.network_events ? Math.round(stats.network_events * 0.3) : 0,
    low: stats?.process_events || 0,
  };

  const handleStartSession = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSessionLoading(true);
    try {
      await api.post("/sessions/start", {
        case_reference: caseReference.trim() || "DFIR-CASE-LIVE",
        notes: sessionNotes.trim() || "Live forensic readiness collection",
      });
      setShowStartModal(false);
      setSessionNotes("");
      if (onSessionChanged) onSessionChanged();
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || "Failed to start forensic session.");
    } finally {
      setSessionLoading(false);
    }
  };

  const handleStopSession = async () => {
    if (!window.confirm("Are you sure you want to conclude the current active forensic monitoring session?")) {
      return;
    }
    setSessionLoading(true);
    try {
      await api.post("/sessions/stop");
      if (onSessionChanged) onSessionChanged();
    } catch (err) {
      alert("Failed to stop monitoring session: " + (err.response?.data?.detail || err.message));
    } finally {
      setSessionLoading(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      {/* Session Management Banner */}
      <div
        style={{
          background: isSessionActive
            ? "linear-gradient(90deg, rgba(16, 185, 129, 0.12) 0%, rgba(13, 27, 42, 0.9) 100%)"
            : "linear-gradient(90deg, rgba(56, 189, 248, 0.08) 0%, rgba(13, 27, 42, 0.9) 100%)",
          border: isSessionActive
            ? "1px solid rgba(16, 185, 129, 0.4)"
            : "1px solid var(--border-card)",
          borderRadius: "var(--radius-md)",
          padding: "16px 22px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "16px",
          boxShadow: isSessionActive ? "0 0 20px rgba(16, 185, 129, 0.08)" : "var(--shadow-card)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
          <div
            style={{
              width: "42px",
              height: "42px",
              borderRadius: "8px",
              background: isSessionActive ? "rgba(16, 185, 129, 0.2)" : "rgba(56, 189, 248, 0.15)",
              border: isSessionActive ? "1px solid var(--sev-low)" : "1px solid var(--accent-cyan)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: isSessionActive ? "var(--sev-low)" : "var(--accent-cyan)",
              fontSize: "18px",
              flexShrink: 0,
            }}
          >
            <FaFingerprint />
          </div>

          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  fontFamily: "var(--font-mono)",
                  color: isSessionActive ? "var(--sev-low)" : "var(--accent-cyan)",
                }}
              >
                {isSessionActive ? "FORENSIC SESSION ACTIVE" : "FORENSIC BASELINE CAPTURE"}
              </span>

              <span
                className="soc-hash-pill"
                style={{
                  cursor: "default",
                  background: isSessionActive ? "rgba(16, 185, 129, 0.15)" : "rgba(255, 255, 255, 0.05)",
                  borderColor: isSessionActive ? "rgba(16, 185, 129, 0.3)" : "var(--border-subtle)",
                  color: isSessionActive ? "#34d399" : "var(--text-muted)",
                  fontFamily: "var(--font-mono)",
                  fontWeight: 700,
                  fontSize: "12px",
                }}
              >
                {isSessionActive ? activeSession.session_id : "SESSION ID: BASELINE"}
              </span>

              {isSessionActive && (
                <span
                  style={{
                    padding: "2px 8px",
                    background: "rgba(56, 189, 248, 0.15)",
                    border: "1px solid rgba(56, 189, 248, 0.3)",
                    borderRadius: "4px",
                    fontSize: "11px",
                    fontFamily: "var(--font-mono)",
                    color: "var(--accent-cyan)",
                  }}
                >
                  CASE: {activeSession.case_reference || "DFIR-CASE-LIVE"}
                </span>
              )}
            </div>

            <div style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "4px" }}>
              {isSessionActive ? (
                <span>
                  Investigator: <strong style={{ color: "var(--text-main)" }}>{activeSession.investigator || "Analyst"}</strong>
                  {" • "}
                  Elapsed: <strong style={{ color: "var(--sev-low)", fontFamily: "var(--font-mono)" }}>{elapsedDuration}</strong>
                  {" • "}
                  Telemetry tagged with discrete session hash
                </span>
              ) : (
                <span>
                  Continuous passive readiness collection active. Tag events to an investigation by initiating a discrete session.
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Session Action Controls */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          {isSessionActive ? (
            <button
              onClick={handleStopSession}
              disabled={sessionLoading}
              className="soc-btn"
              style={{
                background: "rgba(239, 68, 68, 0.18)",
                border: "1px solid var(--sev-critical)",
                color: "#f87171",
                padding: "8px 16px",
                borderRadius: "6px",
                fontWeight: 700,
                fontSize: "12px",
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                cursor: "pointer",
                transition: "all 0.2s ease",
              }}
              title="Conclude active monitoring session"
            >
              {sessionLoading ? <FaSpinner className="spin" /> : <FaStop />}
              <span>Conclude Session</span>
            </button>
          ) : (
            <button
              onClick={() => setShowStartModal(true)}
              disabled={sessionLoading}
              className="soc-btn"
              style={{
                background: "rgba(56, 189, 248, 0.15)",
                border: "1px solid var(--accent-cyan)",
                color: "var(--accent-cyan)",
                padding: "8px 16px",
                borderRadius: "6px",
                fontWeight: 700,
                fontSize: "12px",
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                cursor: "pointer",
                transition: "all 0.2s ease",
              }}
              title="Initiate a discrete forensic monitoring session"
            >
              <FaPlay />
              <span>Initiate Forensic Session</span>
            </button>
          )}
        </div>
      </div>

      {/* Start Session Modal */}
      {showStartModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            background: "rgba(0, 0, 0, 0.75)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: "20px",
          }}
        >
          <div
            style={{
              background: "var(--bg-card)",
              border: "1px solid var(--accent-cyan)",
              borderRadius: "var(--radius-md)",
              width: "100%",
              maxWidth: "500px",
              padding: "24px",
              boxShadow: "0 0 30px rgba(56, 189, 248, 0.2)",
              display: "flex",
              flexDirection: "column",
              gap: "18px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <FaShieldAlt style={{ color: "var(--accent-cyan)", fontSize: "18px" }} />
                <span style={{ fontSize: "16px", fontWeight: 800, color: "var(--text-main)", fontFamily: "var(--font-mono)" }}>
                  INITIATE FORENSIC SESSION
                </span>
              </div>
              <button
                onClick={() => setShowStartModal(false)}
                style={{ background: "transparent", border: "none", color: "var(--text-dim)", cursor: "pointer", fontSize: "16px" }}
              >
                <FaTimes />
              </button>
            </div>

            <p style={{ fontSize: "12px", color: "var(--text-muted)", margin: 0 }}>
              Initiating a monitoring session tags all incoming host filesystem, process, network, and USB artifacts with a unique cryptographically tracked session identifier.
            </p>

            {errorMsg && (
              <div style={{ color: "var(--sev-high)", background: "rgba(244,63,94,0.1)", padding: "8px 12px", borderRadius: "4px", fontSize: "12px" }}>
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleStartSession} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 700, color: "var(--text-muted)", marginBottom: "6px", fontFamily: "var(--font-mono)" }}>
                  CASE REFERENCE IDENTIFIER
                </label>
                <input
                  type="text"
                  value={caseReference}
                  onChange={(e) => setCaseReference(e.target.value)}
                  placeholder="e.g. DFIR-CASE-2026-01"
                  required
                  style={{
                    width: "100%",
                    background: "var(--bg-input)",
                    border: "1px solid var(--border-card)",
                    borderRadius: "4px",
                    padding: "8px 12px",
                    color: "var(--text-main)",
                    fontSize: "13px",
                    fontFamily: "var(--font-mono)",
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 700, color: "var(--text-muted)", marginBottom: "6px", fontFamily: "var(--font-mono)" }}>
                  INVESTIGATION SCOPE / NOTES
                </label>
                <textarea
                  rows={3}
                  value={sessionNotes}
                  onChange={(e) => setSessionNotes(e.target.value)}
                  placeholder="e.g. Targeted live monitoring of unauthorized executable execution and registry tampering."
                  style={{
                    width: "100%",
                    background: "var(--bg-input)",
                    border: "1px solid var(--border-card)",
                    borderRadius: "4px",
                    padding: "8px 12px",
                    color: "var(--text-main)",
                    fontSize: "13px",
                    resize: "none",
                  }}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "6px" }}>
                <button
                  type="button"
                  onClick={() => setShowStartModal(false)}
                  className="soc-btn"
                  style={{
                    background: "rgba(255, 255, 255, 0.05)",
                    border: "1px solid var(--border-subtle)",
                    color: "var(--text-muted)",
                    padding: "8px 16px",
                    borderRadius: "4px",
                    fontSize: "12px",
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sessionLoading}
                  className="soc-btn"
                  style={{
                    background: "var(--accent-cyan)",
                    border: "none",
                    color: "#050b14",
                    fontWeight: 800,
                    padding: "8px 18px",
                    borderRadius: "4px",
                    fontSize: "12px",
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                  }}
                >
                  {sessionLoading ? <FaSpinner className="spin" /> : <FaPlay />}
                  <span>Start Monitoring Session</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Infrastructure Telemetry & Posture Overview */}
      <section className="soc-posture-panel">
        {/* 1. Infrastructure Status */}
        <div className="soc-posture-section">
          <span className="soc-posture-title">
            <FaShieldAlt style={{ color: "var(--accent-cyan)" }} />
            FORENSIC PIPELINE TELEMETRY
          </span>

          <div className="soc-engine-status-row">
            <div className={`soc-status-chip ${isConnected ? "active" : "disconnected"}`} title="FastAPI Forensic Gateway">
              <FaServer size={11} />
              <span>CLOUD API: {isConnected ? "CONNECTED" : "DISCONNECTED"}</span>
            </div>

            <div className={`soc-status-chip ${isConnected ? "active" : "disconnected"}`} title="MongoDB Atlas Cryptographic Vault">
              <FaDatabase size={11} />
              <span>DATABASE: {isConnected ? "CONNECTED" : "UNREACHABLE"}</span>
            </div>

            <div className={`soc-status-chip ${agentTone}`} title="Windows/Linux Host Monitoring Agent">
              <FaDesktop size={11} />
              <span>AGENT: {agentLabel}</span>
            </div>
          </div>
        </div>

        {/* 2. Threat Severity Breakdown */}
        <div className="soc-posture-section">
          <span className="soc-posture-title">
            <FaExclamationTriangle style={{ color: "var(--sev-high)" }} />
            FORENSIC ANOMALY SEVERITY BREAKDOWN
          </span>

          <div className="soc-severity-chips">
            <div className="soc-severity-pill critical" title="Critical Forensic Alerts">
              <span>CRITICAL</span>
              <strong>{severity.critical || 0}</strong>
            </div>

            <div className="soc-severity-pill high" title="High Risk Artifacts (Removable Media / Socket Probes)">
              <span>HIGH</span>
              <strong>{severity.high || 0}</strong>
            </div>

            <div className="soc-severity-pill medium" title="Medium Risk Events">
              <span>MEDIUM</span>
              <strong>{severity.medium || 0}</strong>
            </div>

            <div className="soc-severity-pill low" title="Low Risk / Baseline Ingestion">
              <span>LOW</span>
              <strong>{severity.low || 0}</strong>
            </div>
          </div>
        </div>

        {/* 3. Latest Telemetry Event */}
        <div className="soc-posture-section">
          <span className="soc-posture-title">
            <FaBell style={{ color: "var(--accent-cyan)" }} />
            LATEST INGESTED ARTIFACT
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
    </div>
  );
}

export default ForensicReadinessPosture;
