import { useEffect, useState } from "react";
import api from "../services/api";

function NetworkEvents() {
  const [connections, setConnections] = useState([]);

  useEffect(() => {
    let isMounted = true;
    let timerId = null;
    let isFetching = false;

    const fetchConnections = async () => {
      if (isFetching) return;
      isFetching = true;
      try {
        const response = await api.get("/network-events");
        if (isMounted && Array.isArray(response.data)) {
          setConnections(response.data);
        }
      } catch (error) {
        console.error(error);
      } finally {
        isFetching = false;
        if (isMounted) {
          timerId = setTimeout(fetchConnections, 5000);
        }
      }
    };

    fetchConnections();

    return () => {
      isMounted = false;
      if (timerId) clearTimeout(timerId);
    };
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