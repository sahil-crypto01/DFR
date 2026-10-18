import { useEffect, useState } from "react";
import api from "../services/api";
import DataTable from "../components/DataTable";

function USBEvents() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadEvents();
  }, []);

  const loadEvents = async () => {
    try {
      const res = await api.get("/usb-events");
      setEvents(res.data);
    } catch (err) {
      console.error(err);
    }

    setLoading(false);
  };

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