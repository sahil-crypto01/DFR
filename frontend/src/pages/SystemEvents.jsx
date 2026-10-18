import { useEffect, useState } from "react";
import api from "../services/api";
import DataTable from "../components/DataTable";

function SystemEvents() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadEvents = async () => {
    try {
      const res = await api.get("/system-events");
      setEvents(res.data);
    } catch (err) {
      console.error(err);
    }

    setLoading(false);
  };

  useEffect(() => {
    loadEvents();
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