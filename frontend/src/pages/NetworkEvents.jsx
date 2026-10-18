import { useEffect, useState } from "react";
import api from "../services/api";

function NetworkEvents() {
  const [connections, setConnections] = useState([]);

  const fetchConnections = async () => {
    try {
      const response = await api.get("/network-events");
      setConnections(response.data);
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    fetchConnections();
    const interval = setInterval(fetchConnections, 5000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div>
      <h2>Network Monitor</h2>

      <table className="table">
        <thead>
          <tr>
            <th>PID</th>
            <th>Process</th>
            <th>Local IP</th>
            <th>Remote IP</th>
            <th>Port</th>
            <th>Status</th>
            <th>Protocol</th>
            <th>Risk</th>
          </tr>
        </thead>

        <tbody>
          {connections.map((conn, index) => (
            <tr key={index}>
              <td>{conn.pid}</td>
              <td>{conn.process}</td>
              <td>{conn.local_ip}</td>
              <td>{conn.remote_ip}</td>
              <td>{conn.remote_port}</td>
              <td>{conn.status}</td>
              <td>{conn.protocol}</td>
              <td>{conn.risk}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default NetworkEvents;