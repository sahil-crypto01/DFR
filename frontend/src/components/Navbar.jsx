import { useEffect, useState } from "react";
import { FaBell, FaUserCircle, FaSearch, FaSignOutAlt } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import "../styles/navbar.css";

function Navbar() {
  const [time, setTime] = useState(new Date());
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    navigate("/login");
  };

  return (
    <div className="navbar">

      <div>
        <h2>🛡 Digital Forensic Readiness Framework</h2>
        <p className="subtitle">
          Monitor • Detect • Preserve • Investigate
        </p>
      </div>

      <div className="navbar-right">

        <div className="search-box">
          <FaSearch />
          <input
            type="text"
            placeholder="Search..."
          />
        </div>

        <div className="date-time">
          <span>{time.toLocaleDateString()}</span>
          <span>{time.toLocaleTimeString()}</span>
        </div>

        <FaBell className="icon" />

        <div className="profile">
          <FaUserCircle size={32} />
          <span>Admin</span>
        </div>

        <button className="logout-btn" onClick={handleLogout}>
          <FaSignOutAlt />
          Logout
        </button>

      </div>

    </div>
  );
}

export default Navbar;