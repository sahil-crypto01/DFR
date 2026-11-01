import { useEffect, useState, useCallback, useRef } from "react";
import api from "../services/api";
import DataTable from "../components/DataTable";
import { FaFolderOpen, FaFingerprint, FaTrashAlt, FaCheckCircle } from "react-icons/fa";

function formatLocalTimestamp(ts) {
  if (!ts) return "-";
  try {
    const raw = String(ts).trim();
    let dateObj;
    if (raw.includes("T") && !raw.includes("Z") && !raw.includes("+")) {
      dateObj = new Date(raw + "Z");
    } else {
      dateObj = new Date(raw);
    }
    if (isNaN(dateObj.getTime())) {
      return raw;
    }
    return dateObj.toLocaleString();
  } catch {
    return String(ts);
  }
}

function FileEvents() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const isFetchingRef = useRef(false);

  const loadEvents = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    try {
      const res = await api.get("/file-events");
      if (Array.isArray(res.data)) {
        setEvents(res.data);
      }
    } catch (err) {
      console.error("Failed to load file events:", err);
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
        timerId = setTimeout(poll, 4000);
      }
    };

    poll();

    return () => {
      isMounted = false;
      if (timerId) {
        clearTimeout(timerId);
      }
    };
  }, [loadEvents]);

  const hashesComputed = events.filter((e) => e.sha256 && e.sha256.length === 64).length;
  const deletionsCount = events.filter((e) => {
    const ev = (e.event_type || e.event || "").toUpperCase();
    return ev.includes("DELETE");
  }).length;

  const columns = [
    "Event",
    "File Path",
    "SHA-256 Hash",
    "Timestamp",
  ];

  const rows = events.map((item) => ({
    Event: (item.event_type || item.event || "UNKNOWN").toUpperCase(),
    "File Path": item.file_path || item.destination_path || item.path || "-",
    "SHA-256 Hash": item.sha256 || "-",
    Timestamp: formatLocalTimestamp(item.timestamp || item.received_at),
  }));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* File System Quick Telemetry */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px" }}>
        <div className="soc-stat-card">
          <div className="soc-stat-header">
            <span className="soc-stat-label">File System Events</span>
            <div className="soc-stat-icon-box cyan"><FaFolderOpen /></div>
          </div>
          <div className="soc-stat-value">{events.length}</div>
          <div className="soc-stat-footer">Watchdog Ingestion Stream</div>
        </div>

        <div className="soc-stat-card">
          <div className="soc-stat-header">
            <span className="soc-stat-label">SHA-256 Hashes</span>
            <div className="soc-stat-icon-box emerald"><FaFingerprint /></div>
          </div>
          <div className="soc-stat-value">{hashesComputed}</div>
          <div className="soc-stat-footer">Cryptographic Signatures</div>
        </div>

        <div className="soc-stat-card">
          <div className="soc-stat-header">
            <span className="soc-stat-label">Deleted Files</span>
            <div className="soc-stat-icon-box rose"><FaTrashAlt /></div>
          </div>
          <div className="soc-stat-value" style={{ color: deletionsCount > 0 ? "var(--sev-high)" : "var(--sev-low)" }}>
            {deletionsCount}
          </div>
          <div className="soc-stat-footer">Destructive File Operations</div>
        </div>

        <div className="soc-stat-card">
          <div className="soc-stat-header">
            <span className="soc-stat-label">Watchdog Agent</span>
            <div className="soc-stat-icon-box purple"><FaCheckCircle /></div>
          </div>
          <div className="soc-stat-value" style={{ color: "var(--sev-low)", fontSize: "20px" }}>
            ONLINE
          </div>
          <div className="soc-stat-footer">Kernel Notification Hook</div>
        </div>
      </div>

      <DataTable
        title="📁 File System Integrity & Mutation Events"
        columns={columns}
        data={rows}
        loading={loading && events.length === 0}
        onRefresh={loadEvents}
      />
    </div>
  );
}

export default FileEvents;
