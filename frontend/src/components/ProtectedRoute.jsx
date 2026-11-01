import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { FaShieldAlt, FaLock, FaArrowLeft, FaSpinner } from "react-icons/fa";

function ProtectedRoute({ children, requireAdmin = false }) {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "var(--bg-app)",
          color: "var(--text-muted)",
          gap: "16px",
          fontFamily: "var(--font-mono)",
        }}
      >
        <FaSpinner className="spin" style={{ fontSize: "32px", color: "var(--accent-cyan)" }} />
        <span>AUTHENTICATING DFIR CREDENTIALS...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requireAdmin && !isAdmin) {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "65vh",
          padding: "30px",
          textAlign: "center",
          gap: "16px",
        }}
      >
        <div
          style={{
            width: "64px",
            height: "64px",
            borderRadius: "50%",
            background: "rgba(244, 63, 94, 0.15)",
            border: "1px solid rgba(244, 63, 94, 0.4)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "var(--sev-high)",
            fontSize: "28px",
          }}
        >
          <FaLock />
        </div>
        <h2 style={{ color: "var(--text-main)", fontFamily: "var(--font-mono)" }}>
          403 // ACCESS FORBIDDEN
        </h2>
        <p style={{ color: "var(--text-muted)", maxWidth: "480px", fontSize: "13px" }}>
          This security domain is restricted to authorized Framework Administrators. Your current investigator role is not permitted to access Administrative User Management.
        </p>
        <button
          className="soc-btn soc-btn-primary"
          onClick={() => window.location.href = "/"}
          style={{ marginTop: "8px" }}
        >
          <FaArrowLeft /> Return to Forensic Dashboard
        </button>
      </div>
    );
  }

  return children;
}

export default ProtectedRoute;
