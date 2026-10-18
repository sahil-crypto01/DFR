import { useEffect, useState } from "react";
import api from "../services/api";
import DataTable from "../components/DataTable";

function FileEvents() {

  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadEvents = async () => {

    try {

      const res = await api.get("/file-events");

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
    "Event",
    "Path",
    "Timestamp"
  ];

  const rows = events.map(item => ({
    Event: item.event,
    Path: item.path,
    Timestamp: item.timestamp
  }));

  return (
    <DataTable
      title="📁 File Events"
      columns={columns}
      data={rows}
      loading={loading}
    />
  );
}

export default FileEvents;