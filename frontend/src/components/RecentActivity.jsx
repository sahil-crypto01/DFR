import { useEffect, useState } from "react";
import api from "../services/api";
import "../styles/recentActivity.css";

function formatLocalTimestamp(ts) {
  if (!ts) return "Time unavailable";
  try {
    const raw = String(ts).trim();
    // If it's already an ISO string without Z, treat as UTC
    let dateObj;
    if (raw.includes("T") && !raw.includes("Z") && !raw.includes("+")) {
      dateObj = new Date(raw + "Z");
    } else {
      dateObj = new Date(raw);
    }
    if (isNaN(dateObj.getTime())) {
      return raw;
    }
    return dateObj.toLocaleString();
  } catch {
    return String(ts);
  }
}

function RecentActivity() {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;
    let timerId = null;
    let isFetching = false;

    const fetchActivities = async () => {
      if (isFetching) return;
      isFetching = true;

      try {
        const res = await api.get("/recent-activity");
        if (isMounted) {
          setActivities(Array.isArray(res.data) ? res.data : []);
          setError("");
        }
      } catch (err) {
        if (isMounted) {
          setError("Unable to load recent activity. Retrying...");
        }
      } finally {
        isFetching = false;
        if (isMounted) {
          setLoading(false);
          timerId = setTimeout(fetchActivities, 3000);
        }
      }
    };

    fetchActivities();

    return () => {
      isMounted = false;
      if (timerId) {
        clearTimeout(timerId);
      }
    };
  }, []);

  return (
    <div>
      <h2>📋 Recent Activity</h2>

      {loading && activities.length === 0 && <p>Loading recent activity...</p>}
      {error && activities.length === 0 && (
        <p role="alert" style={{ color: "#dc2626", fontSize: "14px" }}>
          {error}
        </p>
      )}

      <div className="timeline">
        {!loading && activities.length === 0 && !error ? (
          <p>No Recent Activity</p>
        ) : (
          activities.map((activity, index) => (
            <div
              className="timeline-item"
              key={activity.id || `${activity.timestamp}-${activity.type}-${index}`}
            >
              <div className="timeline-dot"></div>

              <div className="timeline-content">
                <h4>
                  {activity.message || activity.event || "Activity Detected"}
                </h4>

                <p>
                  <strong>Category:</strong> {activity.type || "Event"}
                  {activity.event && ` | Action: ${activity.event}`}
                </p>
                <p>
                  <strong>Time:</strong> {formatLocalTimestamp(activity.timestamp)}
                </p>
                {activity.sha256 && (
                  <p style={{ wordBreak: "break-all", fontSize: "12px" }}>
                    <strong>SHA-256:</strong> {activity.sha256}
                  </p>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default RecentActivity;

