import { useEffect, useState, useCallback, useRef } from "react";
import api from "../services/api";
import DataTable from "../components/DataTable";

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

  const columns = [
    "Event",
    "File Path",
    "SHA-256 Hash",
    "Timestamp",
  ];

  const rows = events.map((item) => ({
    Event: item.event_type || item.event || "UNKNOWN",
    "File Path": item.file_path || item.destination_path || item.path || "-",
    "SHA-256 Hash": item.sha256 || "-",
    Timestamp: formatLocalTimestamp(item.timestamp || item.received_at),
  }));

  return (
    <DataTable
      title="📁 File Events"
      columns={columns}
      data={rows}
      loading={loading && events.length === 0}
      onRefresh={loadEvents}
    />
  );
}

export default FileEvents;