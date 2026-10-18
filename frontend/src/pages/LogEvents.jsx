import { useEffect, useState } from "react";
import api from "../services/api";
import DataTable from "../components/DataTable";

function LogEvents() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadEvents();
  }, []);

  const loadEvents = async () => {
    try {
      const res = await api.get("/log-events");
      setEvents(res.data);
    } catch (err) {
      console.error(err);
    }

    setLoading(false);
  };

  const columns = [
    "Level",
    "Message",
    "Timestamp",
  ];

  const rows = events.map((item) => ({
    Level: item.level,
    Message: item.message,
    Timestamp: item.timestamp,
  }));

  return (
    <DataTable
      title="📜 Log Events"
      columns={columns}
      data={rows}
      loading={loading}
    />
  );
}

export default LogEvents;