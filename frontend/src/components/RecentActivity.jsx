import { useEffect, useState } from "react";
import api from "../services/api";
import "../styles/recentActivity.css";

function RecentActivity() {
  const [activities, setActivities] = useState([]);

  useEffect(() => {
    fetchActivities();

    const interval = setInterval(fetchActivities, 5000);

    return () => clearInterval(interval);
  }, []);

  const fetchActivities = async () => {
    try {
      const res = await api.get("/recent-activity");
      setActivities(res.data);
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <div>

      <h2>📋 Recent Activity</h2>

      <div className="timeline">

        {activities.length === 0 ? (

          <p>No Recent Activity</p>

        ) : (

          activities.map((activity, index) => (

            <div className="timeline-item" key={index}>

              <div className="timeline-dot"></div>

              <div className="timeline-content">

                <h4>{activity.event}</h4>

                <p>{activity.timestamp}</p>

              </div>

            </div>

          ))

        )}

      </div>

    </div>
  );
}

export default RecentActivity;