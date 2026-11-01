import { useEffect, useState, useRef } from "react";
import { FaBell, FaSearch, FaSignOutAlt, FaShieldAlt, FaTerminal, FaClock } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import "../styles/navbar.css";

function Navbar() {
  const [time, setTime] = useState(new Date());
  const [searchQuery, setSearchQuery] = useState("");
  const [alerts, setAlerts] = useState([]);
  const [showAlertsDropdown, setShowAlertsDropdown] = useState(false);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();
  const { user, role, logout } = useAuth();

  const username = user?.username || "Admin";
  const displayName = user?.full_name || username;
  const userRole = role || "Analyst";

  // Clock
  useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch quick alerts for the bell icon
  useEffect(() => {
    let isMounted = true;
    const fetchQuickAlerts = async () => {
      try {
        const res = await api.get("/alerts");
        if (isMounted && Array.isArray(res.data)) {
          setAlerts(res.data);
        }
      } catch (err) {
        // Silently fail in header
      }
    };

    fetchQuickAlerts();
    const interval = setInterval(fetchQuickAlerts, 10000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  // Click outside listener for alert dropdown
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowAlertsDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const handleSearchSubmit = (e) => {
    if (e.key === "Enter" && searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const utcString = time.toUTCString().slice(17, 25);
  const localString = time.toLocaleTimeString();

  return (
    <header className="soc-navbar">
      <div className="soc-navbar-left">
        <div className="soc-navbar-brand">
          <div className="soc-navbar-title">
            <FaShieldAlt style={{ color: "var(--accent-cyan)" }} />
            <span>DFRF // FORENSIC WORKSTATION</span>
          </div>
          <span className="soc-navbar-subtitle">
            Digital Forensic Readiness Framework
          </span>
        </div>

        <div className="soc-global-search">
          <FaSearch className="soc-global-search-icon" />
          <input
            type="text"
            placeholder="Global search events, hashes, IPs..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleSearchSubmit}
          />
          <span className="soc-global-search-shortcut">↵ Enter</span>
        </div>
      </div>

      <div className="soc-navbar-right">
        {/* Dual UTC / Local Telemetry Clock */}
        <div className="soc-dual-clock">
          <div className="soc-clock-item">
            <span className="soc-clock-label">UTC:</span>
            <span className="soc-clock-val">{utcString}</span>
          </div>
          <div className="soc-clock-divider"></div>
          <div className="soc-clock-item">
            <span className="soc-clock-label">LOC:</span>
            <span className="soc-clock-val">{localString}</span>
          </div>
        </div>

        {/* Live Pulse */}
        <div className="soc-live-pulse">
          <span className="dot"></span>
          <span>Online</span>
        </div>

        {/* Alerts Dropdown */}
        <div className="soc-notification-wrapper" ref={dropdownRef}>
          <button
            className="soc-icon-btn"
            title="Live Forensic Alerts"
            onClick={() => setShowAlertsDropdown((prev) => !prev)}
            aria-label="Forensic Alerts"
          >
            <FaBell />
            {alerts.length > 0 && (
              <span className="soc-alert-count">{alerts.length}</span>
            )}
          </button>

          {showAlertsDropdown && (
            <div className="soc-alert-dropdown">
              <div className="soc-alert-dropdown-header">
                <span>FORENSIC ANOMALIES & ALERTS ({alerts.length})</span>
                <span
                  style={{ color: "var(--accent-cyan)", cursor: "pointer", fontSize: "11px" }}
                  onClick={() => {
                    setShowAlertsDropdown(false);
                    navigate("/search");
                  }}
                >
                  View All →
                </span>
              </div>
              <div className="soc-alert-dropdown-list">
                {alerts.length === 0 ? (
                  <div style={{ padding: "16px", textAlign: "center", color: "var(--text-dim)", fontSize: "12px" }}>
                    No critical forensic anomalies currently reported.
                  </div>
                ) : (
                  alerts.map((al, idx) => (
                    <div
                      key={al.id || idx}
                      className="soc-alert-dropdown-item"
                      onClick={() => {
                        setShowAlertsDropdown(false);
                        navigate("/network-events");
                      }}
                    >
                      <div className="soc-alert-dropdown-item-top">
                        <span className={`badge-severity badge-${(al.severity || "medium").toLowerCase()}`}>
                          {al.severity || "MED"}
                        </span>
                        <span className="soc-alert-dropdown-time">{al.time || al.timestamp}</span>
                      </div>
                      <span className="soc-alert-dropdown-title">{al.title || al.event}</span>
                      <span className="soc-alert-dropdown-msg">{al.message}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Identity Pill */}
        <div className="soc-user-profile">
          <div className="soc-user-avatar">
            {displayName.slice(0, 2).toUpperCase()}
          </div>
          <div className="soc-user-info">
            <span className="soc-user-name">{displayName}</span>
            <span className="soc-user-role">{userRole}</span>
          </div>
        </div>

        {/* Logout */}
        <button className="soc-btn-logout" onClick={handleLogout} title="Sign Out of Forensic Console">
          <FaSignOutAlt />
          <span>Exit</span>
        </button>
      </div>
    </header>
  );
}

export default Navbar;
