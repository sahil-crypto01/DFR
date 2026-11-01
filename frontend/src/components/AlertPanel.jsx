import { useEffect, useState } from "react";
import { FaExclamationTriangle, FaShieldAlt } from "react-icons/fa";
import api from "../services/api";
import "../styles/alert.css";

function AlertPanel() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const fetchAlerts = async () => {
      try {
        const res = await api.get("/alerts");
        if (isMounted && Array.isArray(res.data)) {
          setAlerts(res.data);
        }
      } catch (err) {
        console.error("Alerts error:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchAlerts();
    const interval = setInterval(fetchAlerts, 8000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <div className="soc-alert-feed">
      {loading && alerts.length === 0 ? (
        <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "8px" }}>
          <div className="soc-skeleton" style={{ height: "42px" }}></div>
          <div className="soc-skeleton" style={{ height: "42px" }}></div>
        </div>
      ) : alerts.length === 0 ? (
        <div className="soc-empty-state" style={{ padding: "24px" }}>
          <FaShieldAlt className="soc-empty-icon" style={{ color: "var(--sev-low)" }} />
          <span className="soc-empty-title">All Endpoints Monitored & Verified</span>
          <span className="soc-empty-desc">No unhandled forensic anomalies reported by collectors.</span>
        </div>
      ) : (
        alerts.map((al, idx) => {
          const sevKey = (al.severity || "medium").toLowerCase();
          return (
            <div key={al.id || idx} className={`soc-alert-card ${sevKey}`}>
              <div className="soc-alert-top">
                <span className={`badge-severity badge-${sevKey}`}>
                  <FaExclamationTriangle size={10} />
                  {al.severity || "MEDIUM"}
                </span>
                <span className="soc-alert-time">{al.time || al.timestamp}</span>
              </div>

              <span className="soc-alert-title">{al.title || al.event}</span>
              <span className="soc-alert-msg">{al.message}</span>
            </div>
          );
        })
      )}
    </div>
  );
}

export default AlertPanel;
