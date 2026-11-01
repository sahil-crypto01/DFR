import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { FaShieldAlt, FaUser, FaLock, FaExclamationTriangle, FaSpinner } from "react-icons/fa";
import { useAuth } from "../context/AuthContext";
import "../styles/login.css";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const from = location.state?.from?.pathname || "/";

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await login(username, password);
      navigate(from, { replace: true });
    } catch (err) {
      const msg =
        err.response?.data?.detail ||
        (err.code === "ECONNABORTED" || !err.response
          ? "Unable to reach backend server. Please verify backend connection and status."
          : "Invalid Username/Email or Password.");
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="soc-login-container">
      <div className="soc-login-card">
        {/* Header */}
        <div className="soc-login-header">
          <div className="soc-login-logo">
            <FaShieldAlt />
          </div>
          <div className="soc-login-title">DFIR ACCESS PORTAL</div>
          <div className="soc-login-subtitle">Digital Forensic Readiness Framework</div>
          <div className="soc-login-badge">
            FORENSIC INVESTIGATION GATEWAY
          </div>
        </div>

        {/* Error notification */}
        {error && (
          <div className="soc-login-error">
            <FaExclamationTriangle />
            <span>{error}</span>
          </div>
        )}

        {/* Login Form */}
        <form className="soc-login-form" onSubmit={handleLogin}>
          <div className="soc-form-group">
            <label className="soc-form-label">Investigator Handle or Email</label>
            <div className="soc-input-wrapper">
              <FaUser className="soc-input-icon" />
              <input
                type="text"
                className="soc-input"
                placeholder="Username or registered email"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={loading}
                required
                autoComplete="username"
              />
            </div>
          </div>

          <div className="soc-form-group">
            <label className="soc-form-label">Investigator Password</label>
            <div className="soc-input-wrapper">
              <FaLock className="soc-input-icon" />
              <input
                type="password"
                className="soc-input"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                required
                autoComplete="current-password"
              />
            </div>
          </div>

          <button
            type="submit"
            className="soc-login-btn"
            disabled={loading}
          >
            {loading ? (
              <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                <FaSpinner className="spin" /> Authenticating Session...
              </span>
            ) : (
              "Authenticate Investigator"
            )}
          </button>
        </form>

        {/* Register link */}
        <div style={{ textAlign: "center", fontSize: "12px", color: "var(--text-muted)", marginTop: "4px" }}>
          Need an investigator account?{" "}
          <Link
            to="/register"
            style={{ color: "var(--accent-cyan)", textDecoration: "none", fontWeight: 600 }}
          >
            Register investigator account
          </Link>
        </div>

        {/* Security Notice Footer */}
        <div className="soc-login-footer">
          <span>RESTRICTED ACCESS SYSTEM</span>
          <span style={{ color: "var(--text-dim)", fontSize: "10px" }}>
            All activities, queries, and cryptographic hashes are audited.
          </span>
        </div>
      </div>
    </div>
  );
}

export default Login;
