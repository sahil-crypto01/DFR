import { Link } from "react-router-dom";
import { FaArrowRight } from "react-icons/fa";
import "../styles/cards.css";

function StatCard({
  title,
  value,
  icon,
  color = "var(--accent-cyan)",
  to = "/",
  status = "ACTIVE",
  updated = "LIVE SYNC",
}) {
  return (
    <Link
      to={to}
      className="soc-stat-card"
      style={{ "--card-accent": color }}
      title={`Open ${title}`}
    >
      <div className="soc-card-header">
        <div className="soc-card-title-group">
          <div className="soc-card-icon">{icon}</div>
          <span className="soc-card-title">{title}</span>
        </div>
        <span className="soc-card-status-badge">
          <span
            style={{
              width: "5px",
              height: "5px",
              borderRadius: "50%",
              background: "currentColor",
            }}
          ></span>
          {status}
        </span>
      </div>

      <div className="soc-card-body">
        <div className="soc-card-metric">
          {typeof value === "number" ? value.toLocaleString() : value ?? 0}
        </div>
      </div>

      <div className="soc-card-footer">
        <span className="soc-card-action">
          <span>Inspect</span>
          <FaArrowRight size={10} />
        </span>
        <span className="soc-card-updated">{updated}</span>
      </div>
    </Link>
  );
}

export default StatCard;
