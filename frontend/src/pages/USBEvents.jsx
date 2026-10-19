import { useEffect, useState } from "react";
import api from "../services/api";
import DataTable from "../components/DataTable";

function USBEvents() {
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
        const res = await api.get("/usb-events");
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
    "Device",
    "Mount Point",
    "File System",
    "Timestamp",
  ];

  const rows = events.map((item) => ({
    Device: item.device,
    "Mount Point": item.mount_point,
    "File System": item.file_system,
    Timestamp: item.timestamp,
  }));

  return (
    <DataTable
      title="🔌 USB Events"
      columns={columns}
      data={rows}
      loading={loading}
    />
  );
}

export default USBEvents;