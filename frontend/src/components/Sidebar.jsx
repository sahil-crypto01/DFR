import {
  FaHome,
  FaDesktop,
  FaNetworkWired,
  FaUsb,
  FaFileAlt,
  FaSearch,
  FaFilePdf,
  FaShieldAlt,
  FaChartBar,
  FaUsers,
} from "react-icons/fa";

import { NavLink } from "react-router-dom";
import "../styles/sidebar.css";

function Sidebar() {
  const menuItems = [
    // Dashboard
    { name: "Dashboard", icon: <FaHome />, path: "/" },

    // Live Monitoring Modules
    {
      name: "Process Monitor",
      icon: <FaDesktop />,
      path: "/process-monitor",
    },
    {
      name: "System Monitor",
      icon: <FaDesktop />,
      path: "/system-events",
    },
    {
      name: "Network Monitor",
      icon: <FaNetworkWired />,
      path: "/network-events",
    },
    {
      name: "USB Monitor",
      icon: <FaUsb />,
      path: "/usb-events",
    },
    {
      name: "Log Monitor",
      icon: <FaFileAlt />,
      path: "/log-events",
    },

    // Investigation
    {
      name: "Search",
      icon: <FaSearch />,
      path: "/search",
    },
    {
      name: "Evidence",
      icon: <FaShieldAlt />,
      path: "/evidence",
    },
    {
      name: "Reports",
      icon: <FaFilePdf />,
      path: "/reports",
    },

    // Analytics & Management
    {
      name: "Analytics",
      icon: <FaChartBar />,
      path: "/analytics",
    },
    {
      name: "User Management",
      icon: <FaUsers />,
      path: "/users",
    },
  ];

  return (
    <div className="sidebar">

      <div className="logo">
        <FaShieldAlt className="logo-icon" />
        <h2>DFR Framework</h2>
        <p>Digital Forensic Readiness</p>
      </div>

      <div className="menu">
        {menuItems.map((item) => (
          <NavLink
            key={item.name}
            to={item.path}
            className={({ isActive }) =>
              isActive ? "menu-item active" : "menu-item"
            }
          >
            {item.icon}
            <span>{item.name}</span>
          </NavLink>
        ))}
      </div>

      <div className="sidebar-footer">
        <h4>System Status</h4>

        <div className="status">
          <span className="status-dot"></span>
          Monitoring Active
        </div>

      </div>

    </div>
  );
}

export default Sidebar;