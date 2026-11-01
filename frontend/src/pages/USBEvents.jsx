import { useEffect, useState, useCallback, useRef } from "react";
import api from "../services/api";
import DataTable from "../components/DataTable";
import { FaUsb, FaHdd, FaExclamationTriangle } from "react-icons/fa";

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

function USBEvents() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const isFetchingRef = useRef(false);

  const loadEvents = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    try {
      const res = await api.get("/usb-events");
      if (Array.isArray(res.data)) {
        setEvents(res.data);
      }
    } catch (err) {
      console.error("USB events fetch error:", err);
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

  const columns = [
    "Device / Volume",
    "Mount Point",
    "File System",
    "Event",
    "Timestamp",
  ];

  const rows = events.map((item) => ({
    "Device / Volume": item.device || "Removable Drive",
    "Mount Point": item.mount_point || item.mountpoint || "-",
    "File System": item.file_system || item.filesystem || "NTFS / FAT32",
    Event: item.event || item.action || "CONNECTED",
    Timestamp: formatTimestamp(item.timestamp || item.created_at),
  }));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* USB Telemetry Quick Overview */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px" }}>
        <div className="soc-stat-card">
          <div className="soc-stat-header">
            <span className="soc-stat-label">Total USB Events</span>
            <div className="soc-stat-icon-box purple"><FaUsb /></div>
          </div>
          <div className="soc-stat-value">{events.length}</div>
          <div className="soc-stat-footer">Removable Media Log</div>
        </div>

        <div className="soc-stat-card">
          <div className="soc-stat-header">
            <span className="soc-stat-label">Physical Drives Logged</span>
            <div className="soc-stat-icon-box cyan"><FaHdd /></div>
          </div>
          <div className="soc-stat-value">
            {new Set(events.map((e) => e.device)).size}
          </div>
          <div className="soc-stat-footer">Unique Serial / Volume IDs</div>
        </div>

        <div className="soc-stat-card">
          <div className="soc-stat-header">
            <span className="soc-stat-label">Data Exfiltration Risk</span>
            <div className="soc-stat-icon-box amber"><FaExclamationTriangle /></div>
          </div>
          <div className="soc-stat-value" style={{ color: events.length > 0 ? "var(--sev-medium)" : "var(--sev-low)" }}>
            {events.length > 0 ? "MONITORED" : "CLEAR"}
          </div>
          <div className="soc-stat-footer">Port Watchdog Active</div>
        </div>
      </div>

      <DataTable
        title="🔌 Removable Media & USB Device Forensics"
        columns={columns}
        data={rows}
        loading={loading && events.length === 0}
        onRefresh={loadEvents}
      />
    </div>
  );
}

export default USBEvents;
