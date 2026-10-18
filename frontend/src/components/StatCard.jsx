import "../styles/cards.css";

function StatCard({ title, value, icon, color }) {
  return (
    <div
      className="stat-card"
      style={{
        borderLeftColor: color,
      }}
    >
      <div className="card-top">

        <div>

          <div className="card-title">
            {title}
          </div>

          <div className="card-value">
            {value}
          </div>

        </div>

        <div
          className="card-icon"
          style={{ color }}
        >
          {icon}
        </div>

      </div>

      <div className="card-footer">

        <span className="trend">
          ▲ Live
        </span>

        <span className="updated">
          Updated Now
        </span>

      </div>
    </div>
  );
}

export default StatCard;