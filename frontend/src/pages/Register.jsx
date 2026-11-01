import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FaShieldAlt,
  FaUser,
  FaEnvelope,
  FaLock,
  FaExclamationTriangle,
  FaCheckCircle,
  FaSpinner,
  FaIdCard,
} from "react-icons/fa";
import { useAuth } from "../context/AuthContext";
import "../styles/login.css";

function Register() {
  const navigate = useNavigate();
  const { register } = useAuth();

  const [form, setForm] = useState({
    fullName: "",
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    // Client-side validations
    if (!form.fullName.trim() || !form.username.trim() || !form.email.trim()) {
      setError("All fields are required.");
      return;
    }

    if (form.password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      setError("Password must contain both letters and numbers.");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("Password and confirmation password do not match.");
      return;
    }

    setLoading(true);

    try {
      await register(form);
      setSuccess("Investigator account registered successfully! Redirecting to login portal...");
      setTimeout(() => {
        navigate("/login");
      }, 2000);
    } catch (err) {
      const msg =
        err.response?.data?.detail ||
        (err.code === "ECONNABORTED" || !err.response
          ? "Unable to reach backend server. Please verify your connection."
          : "Registration failed. Please check your inputs.");
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="soc-login-container">
      <div className="soc-login-card" style={{ maxWidth: "480px" }}>
        {/* Header */}
        <div className="soc-login-header">
          <div className="soc-login-logo">
            <FaShieldAlt />
          </div>
          <div className="soc-login-title">INVESTIGATOR ONBOARDING</div>
          <div className="soc-login-subtitle">Digital Forensic Readiness Framework</div>
          <div className="soc-login-badge">
            DFIR EXAMINER CREDENTIAL PORTAL
          </div>
        </div>

        {/* Error / Success Notifications */}
        {error && (
          <div className="soc-login-error">
            <FaExclamationTriangle />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div
            style={{
              background: "rgba(34, 197, 94, 0.15)",
              border: "1px solid rgba(34, 197, 94, 0.4)",
              color: "var(--sev-low)",
              padding: "10px 14px",
              borderRadius: "var(--radius-sm)",
              fontSize: "12px",
              fontFamily: "var(--font-mono)",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <FaCheckCircle />
            <span>{success}</span>
          </div>
        )}

        {/* Registration Form */}
        <form className="soc-login-form" onSubmit={handleRegister}>
          <div className="soc-form-group">
            <label className="soc-form-label">Full Legal / Agent Name</label>
            <div className="soc-input-wrapper">
              <FaIdCard className="soc-input-icon" />
              <input
                type="text"
                name="fullName"
                className="soc-input"
                placeholder="e.g. John Doe"
                value={form.fullName}
                onChange={handleChange}
                disabled={loading}
                required
              />
            </div>
          </div>

          <div className="soc-form-group">
            <label className="soc-form-label">Operator Handle / Username</label>
            <div className="soc-input-wrapper">
              <FaUser className="soc-input-icon" />
              <input
                type="text"
                name="username"
                className="soc-input"
                placeholder="e.g. j.doe"
                value={form.username}
                onChange={handleChange}
                disabled={loading}
                required
                autoComplete="username"
              />
            </div>
          </div>

          <div className="soc-form-group">
            <label className="soc-form-label">Official Email Address</label>
            <div className="soc-input-wrapper">
              <FaEnvelope className="soc-input-icon" />
              <input
                type="email"
                name="email"
                className="soc-input"
                placeholder="e.g. j.doe@agency.gov"
                value={form.email}
                onChange={handleChange}
                disabled={loading}
                required
                autoComplete="email"
              />
            </div>
          </div>

          <div className="soc-form-group">
            <label className="soc-form-label">Security Password (Min 8 chars, letters & numbers)</label>
            <div className="soc-input-wrapper">
              <FaLock className="soc-input-icon" />
              <input
                type="password"
                name="password"
                className="soc-input"
                placeholder="••••••••••••"
                value={form.password}
                onChange={handleChange}
                disabled={loading}
                required
                autoComplete="new-password"
              />
            </div>
          </div>

          <div className="soc-form-group">
            <label className="soc-form-label">Confirm Security Password</label>
            <div className="soc-input-wrapper">
              <FaLock className="soc-input-icon" />
              <input
                type="password"
                name="confirmPassword"
                className="soc-input"
                placeholder="••••••••••••"
                value={form.confirmPassword}
                onChange={handleChange}
                disabled={loading}
                required
                autoComplete="new-password"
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
                <FaSpinner className="spin" /> Registering Account...
              </span>
            ) : (
              "Complete Registration"
            )}
          </button>
        </form>

        {/* Footer Navigation Link */}
        <div style={{ textAlign: "center", fontSize: "12px", color: "var(--text-muted)", marginTop: "4px" }}>
          Already have an authorized account?{" "}
          <Link
            to="/login"
            style={{ color: "var(--accent-cyan)", textDecoration: "none", fontWeight: 600 }}
          >
            Sign in here
          </Link>
        </div>

        {/* Security Notice Footer */}
        <div className="soc-login-footer">
          <span>ROLE ASSIGNMENT: INVESTIGATOR (USER)</span>
          <span style={{ color: "var(--text-dim)", fontSize: "10px" }}>
            New public registrations are provisioned with standard forensic examiner privileges.
          </span>
        </div>
      </div>
    </div>
  );
}

export default Register;
