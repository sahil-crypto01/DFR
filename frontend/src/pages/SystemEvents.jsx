import { useEffect, useState } from "react";
import api from "../services/api";
import DataTable from "../components/DataTable";

function SystemEvents() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    let timerId = null;
    let isFetching = false;

    const loadEvents = async () => {
      if (isFetching) return;
      isFetching = true;
      try {
        const res = await api.get("/system-events");
        if (isMounted && Array.isArray(res.data)) {
          setEvents(res.data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        isFetching = false;
        if (isMounted) {
          setLoading(false);
          timerId = setTimeout(loadEvents, 5000);
        }
      }
    };

    loadEvents();

    return () => {
      isMounted = false;
      if (timerId) clearTimeout(timerId);
    };
  }, []);


  const columns = [
    "Hostname",
    "User",
    "OS",
    "CPU %",
    "RAM %",
    "Disk %",
    "Timestamp",
  ];

  const rows = events.map((item) => ({
    Hostname: item.hostname,
    User: item.user,
    OS: item.os,
    "CPU %": item.cpu_usage,
    "RAM %": item.ram_usage,
    "Disk %": item.disk_usage,
    Timestamp: item.timestamp,
  }));

  return (
    <DataTable
      title="💻 System Events"
      columns={columns}
      data={rows}
      loading={loading}
    />
  );
}

export default SystemEvents;