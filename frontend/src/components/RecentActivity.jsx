import { useEffect, useState, useMemo } from "react";
import { FaSearch, FaCopy, FaCheck, FaSyncAlt } from "react-icons/fa";
import api from "../services/api";
import "../styles/recentActivity.css";

function formatLocalTimestamp(ts) {
  if (!ts) return "Time unavailable";
  try {
    const raw = String(ts).trim();
    let dateObj;
    if (raw.includes("T") && !raw.includes("Z") && !raw.includes("+")) {
      dateObj = new Date(raw + "Z");
    } else {
      dateObj = new Date(raw);
    }
    if (isNaN(dateObj.getTime())) return raw;
    return dateObj.toLocaleString();
  } catch {
    return String(ts);
  }
}

function RecentActivity() {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [selectedSeverity, setSelectedSeverity] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedId, setCopiedId] = useState(null);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    let isMounted = true;
    let timerId = null;
    let isFetching = false;

    const fetchActivities = async () => {
      if (isFetching || isPaused) return;
      isFetching = true;

      try {
        const res = await api.get("/recent-activity");
        if (isMounted) {
          setActivities(Array.isArray(res.data) ? res.data : []);
          setError("");
        }
      } catch (err) {
        if (isMounted) {
          setError("Unable to sync recent activity feed. Retrying...");
        }
      } finally {
        isFetching = false;
        if (isMounted) {
          setLoading(false);
          timerId = setTimeout(fetchActivities, 4000);
        }
      }
    };

    fetchActivities();

    return () => {
      isMounted = false;
      if (timerId) clearTimeout(timerId);
    };
  }, [isPaused]);

  const copyHash = (hash, id) => {
    if (!hash) return;
    navigator.clipboard.writeText(hash);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const filteredActivities = useMemo(() => {
    return activities.filter((item) => {
      // Category filter
      if (
        selectedCategory !== "ALL" &&
        item.type?.toUpperCase() !== selectedCategory.toUpperCase()
      ) {
        return false;
      }

      // Severity filter
      if (
        selectedSeverity !== "ALL" &&
        (item.severity || "LOW").toUpperCase() !== selectedSeverity.toUpperCase()
      ) {
        return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const msg = (item.message || "").toLowerCase();
        const path = (item.file_path || "").toLowerCase();
        const hash = (item.sha256 || "").toLowerCase();
        const action = (item.event || "").toLowerCase();
        const src = (item.source || "").toLowerCase();
        if (
          !msg.includes(q) &&
          !path.includes(q) &&
          !hash.includes(q) &&
          !action.includes(q) &&
          !src.includes(q)
        ) {
          return false;
        }
      }

      return true;
    });
  }, [activities, selectedCategory, selectedSeverity, searchQuery]);

  const categories = ["ALL", "FILE", "SYSTEM", "NETWORK", "USB", "LOG"];
  const severities = ["ALL", "CRITICAL", "HIGH", "MEDIUM", "LOW"];

  return (
    <div className="soc-timeline-container">
      {/* Filter and Search Toolbar */}
      <div className="soc-timeline-toolbar">
        <div className="soc-filter-pills">
          {categories.map((cat) => (
            <button
              key={cat}
              className={`soc-filter-pill-btn ${selectedCategory === cat ? "active" : ""}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {/* Severity selector */}
          <select
            value={selectedSeverity}
            onChange={(e) => setSelectedSeverity(e.target.value)}
            className="soc-filter-pill-btn"
            style={{ cursor: "pointer", background: "var(--bg-input)" }}
            aria-label="Filter Severity"
          >
            {severities.map((sev) => (
              <option key={sev} value={sev}>
                {sev === "ALL" ? "ALL SEVERITY" : sev}
              </option>
            ))}
          </select>

          {/* Quick Search */}
          <div className="soc-timeline-search">
            <FaSearch className="soc-timeline-search-icon" />
            <input
              type="text"
              placeholder="Filter timeline..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {/* Pause / Resume Live Polling */}
          <button
            className="soc-filter-pill-btn"
            onClick={() => setIsPaused(!isPaused)}
            title={isPaused ? "Resume Live Feed" : "Pause Live Feed"}
          >
            <FaSyncAlt style={{ animation: isPaused ? "none" : "spin 3s linear infinite" }} />
          </button>
        </div>
      </div>

      {/* Error notification */}
      {error && activities.length === 0 && (
        <div style={{ color: "var(--sev-critical)", fontSize: "12px", fontFamily: "var(--font-mono)" }}>
          {error}
        </div>
      )}

      {/* Timeline List */}
      <div className="soc-timeline-list">
        {loading && activities.length === 0 ? (
          <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div className="soc-skeleton" style={{ height: "48px" }}></div>
            <div className="soc-skeleton" style={{ height: "48px" }}></div>
            <div className="soc-skeleton" style={{ height: "48px" }}></div>
          </div>
        ) : filteredActivities.length === 0 ? (
          <div style={{ padding: "32px", textAlign: "center", color: "var(--text-dim)", fontSize: "13px" }}>
            No security events found matching the current filter.
          </div>
        ) : (
          filteredActivities.map((item, idx) => {
            const sevKey = (item.severity || "low").toLowerCase();
            const itemId = item.id || `act-${idx}`;

            return (
              <div key={itemId} className="soc-timeline-item">
                <span className={`soc-timeline-marker ${sevKey}`}></span>

                <div className="soc-timeline-content">
                  <div className="soc-timeline-top">
                    <div className="soc-timeline-meta">
                      <span className="category-pill active">{item.type || "Event"}</span>
                      {item.event && (
                        <span className={`badge-severity badge-${sevKey}`}>
                          {item.event}
                        </span>
                      )}
                      {item.source && (
                        <span style={{ fontSize: "10px", color: "var(--text-dim)", fontFamily: "var(--font-mono)" }}>
                          src: {item.source}
                        </span>
                      )}
                    </div>
                    <span className="soc-timeline-time">
                      {formatLocalTimestamp(item.timestamp)}
                    </span>
                  </div>

                  <span className="soc-timeline-msg">
                    {item.message || "Event Detected"}
                  </span>

                  {item.file_path && (
                    <span className="soc-timeline-path">{item.file_path}</span>
                  )}

                  {item.sha256 && (
                    <span
                      className="soc-timeline-hash"
                      onClick={() => copyHash(item.sha256, itemId)}
                      title="Click to copy SHA-256 hash"
                    >
                      {copiedId === itemId ? <FaCheck color="var(--sev-low)" /> : <FaCopy />}
                      <span>SHA-256: {item.sha256.slice(0, 16)}...{item.sha256.slice(-8)}</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export default RecentActivity;
