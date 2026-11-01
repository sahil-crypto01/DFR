import { useState, useEffect } from "react";
import { NavLink } from "react-router-dom";
import {
  FaShieldAlt,
  FaThLarge,
  FaFolder,
  FaMicrochip,
  FaDesktop,
  FaNetworkWired,
  FaUsb,
  FaFileAlt,
  FaSearch,
  FaFingerprint,
  FaFilePdf,
  FaChartBar,
  FaUsers,
  FaAngleLeft,
  FaAngleRight,
  FaServer,
  FaDatabase
} from "react-icons/fa";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import "../styles/sidebar.css";

function Sidebar() {
  const { isAdmin } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [apiOnline, setApiOnline] = useState(true);

  // Ping backend health periodically
  useEffect(() => {
    let isMounted = true;
    const checkHealth = async () => {
      try {
        await api.get("/health");
        if (isMounted) setApiOnline(true);
      } catch (e) {
        if (isMounted) setApiOnline(false);
      }
    };

    checkHealth();
    const interval = setInterval(checkHealth, 20000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  const navGroups = [
    {
      group: "Overview",
      items: [
        { name: "Dashboard", path: "/", icon: <FaThLarge /> },
      ],
    },
    {
      group: "Live Telemetry",
      items: [
        { name: "File Monitor", path: "/file-events", icon: <FaFolder /> },
        { name: "Process Monitor", path: "/process-monitor", icon: <FaMicrochip /> },
        { name: "System Monitor", path: "/system-events", icon: <FaDesktop /> },
        { name: "Network Monitor", path: "/network-events", icon: <FaNetworkWired /> },
        { name: "USB Monitor", path: "/usb-events", icon: <FaUsb /> },
        { name: "Log Monitor", path: "/log-events", icon: <FaFileAlt /> },
      ],
    },
    {
      group: "Forensic Investigation",
      items: [
        { name: "Evidence Integrity", path: "/evidence", icon: <FaFingerprint /> },
        { name: "Advanced Search", path: "/search", icon: <FaSearch /> },
        { name: "Forensic Reports", path: "/reports", icon: <FaFilePdf /> },
        { name: "Forensic Analytics", path: "/analytics", icon: <FaChartBar /> },
      ],
    },
    ...(isAdmin
      ? [
          {
            group: "Administration",
            items: [
              { name: "User Management", path: "/users", icon: <FaUsers /> },
            ],
          },
        ]
      : []),
  ];

  return (
    <aside className={`soc-sidebar ${collapsed ? "collapsed" : ""}`}>
      {/* Brand Header */}
      <div className="soc-sidebar-header">
        <NavLink to="/" className="soc-sidebar-brand" title="DFRF Forensic Workstation">
          <div className="soc-sidebar-logo-icon">
            <FaShieldAlt />
          </div>
          {!collapsed && (
            <div className="soc-sidebar-brand-text">
              <span className="soc-sidebar-brand-title">DFRF // FORENSICS</span>
              <span className="soc-sidebar-brand-sub">READINESS FRAMEWORK</span>
            </div>
          )}
        </NavLink>

        <button
          className="soc-sidebar-collapse-btn"
          onClick={() => setCollapsed(!collapsed)}
          title={collapsed ? "Expand Sidebar" : "Collapse Sidebar"}
          aria-label="Toggle Sidebar"
        >
          {collapsed ? <FaAngleRight /> : <FaAngleLeft />}
        </button>
      </div>

      {/* Nav Menu */}
      <nav className="soc-sidebar-nav">
        {navGroups.map((grp) => (
          <div key={grp.group} className="soc-nav-group">
            {!collapsed && <span className="soc-nav-heading">{grp.group}</span>}
            {grp.items.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `soc-nav-item ${isActive ? "active" : ""}`
                }
                title={collapsed ? item.name : ""}
              >
                <span className="soc-nav-icon">{item.icon}</span>
                <span className="soc-nav-label">{item.name}</span>
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {/* System Status Footer */}
      <div className="soc-sidebar-footer">
        <div className="soc-sidebar-footer-content">
          <div className="soc-status-row">
            <span className="soc-status-label">
              <FaServer style={{ marginRight: "4px" }} /> Cloud API
            </span>
            <span className="soc-status-value">
              <span
                className="soc-status-dot-sm"
                style={{
                  background: apiOnline ? "var(--sev-low)" : "var(--sev-critical)",
                  boxShadow: apiOnline ? "0 0 6px var(--sev-low)" : "0 0 6px var(--sev-critical)",
                }}
              ></span>
              {apiOnline ? "ONLINE" : "OFFLINE"}
            </span>
          </div>

          <div className="soc-status-row">
            <span className="soc-status-label">
              <FaDatabase style={{ marginRight: "4px" }} /> Database
            </span>
            <span className="soc-status-value">
              <span className="soc-status-dot-sm"></span>
              CONNECTED
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
