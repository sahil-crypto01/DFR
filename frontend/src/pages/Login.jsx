import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaShieldAlt, FaUser, FaLock, FaExclamationTriangle, FaSpinner } from "react-icons/fa";
import api from "../services/api";
import "../styles/login.css";

function Login() {
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const login = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await api.post("/login", {
        username,
        password,
      });

      localStorage.setItem("token", res.data.access_token);
      localStorage.setItem("role", res.data.role);

      navigate("/");
    } catch (err) {
      const msg =
        err.response?.data?.detail ||
        (err.code === "ECONNABORTED" || !err.response
          ? "Unable to reach backend server. Please check your backend URL and network connection."
          : "Invalid Username or Password");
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
          <div className="soc-login-title">DFRF COMMAND TERMINAL</div>
          <div className="soc-login-subtitle">Digital Forensic Readiness Framework</div>
          <div className="soc-login-badge">
            SOC AUTHENTICATION GATEWAY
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
        <form className="soc-login-form" onSubmit={login}>
          <div className="soc-form-group">
            <label className="soc-form-label">Operator Identifier</label>
            <div className="soc-input-wrapper">
              <FaUser className="soc-input-icon" />
              <input
                type="text"
                className="soc-input"
                placeholder="Enter operator username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={loading}
                required
                autoComplete="username"
              />
            </div>
          </div>

          <div className="soc-form-group">
            <label className="soc-form-label">Security Credential</label>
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
                <FaSpinner className="spin" /> Authenticating...
              </span>
            ) : (
              "Initialize Session"
            )}
          </button>
        </form>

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
