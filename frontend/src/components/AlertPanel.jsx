import { useEffect, useState } from "react";
import api from "../services/api";
import "../styles/alert.css";

function AlertPanel() {
  const [alerts, setAlerts] = useState([]);

  useEffect(() => {
    fetchAlerts();

    const interval = setInterval(fetchAlerts, 5000);

    return () => clearInterval(interval);
  }, []);

  const fetchAlerts = async () => {
    try {
      const res = await api.get("/alerts");
      setAlerts(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const getSeverity = (type = "") => {
    const value = type.toLowerCase();

    if (value.includes("usb")) return "high";
    if (value.includes("network")) return "medium";
    return "low";
  };

  return (
    <div>
      <h2>🚨 Live Alerts</h2>

      {alerts.length === 0 ? (
        <p>No Alerts Available</p>
      ) : (
        alerts.map((alert, index) => {
          const severity = getSeverity(alert.event);

          return (
            <div key={index} className={`alert-card ${severity}`}>
              <div className="alert-header">
                <span className="severity">
                  {severity.toUpperCase()}
                </span>

                <span>{alert.timestamp}</span>
              </div>

              <div className="alert-event">
                {alert.event}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}

export default AlertPanel;