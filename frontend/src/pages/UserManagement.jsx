import { useEffect, useState, useCallback } from "react";
import {
  FaUserShield,
  FaUserPlus,
  FaTrashAlt,
  FaShieldAlt,
  FaCheckCircle,
  FaTimesCircle,
  FaToggleOn,
  FaToggleOff,
  FaSpinner,
} from "react-icons/fa";
import api from "../services/api";
import "../styles/users.css";
import "../styles/table.css";

function UserManagement() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    fullName: "",
    username: "",
    email: "",
    password: "",
    role: "User",
    status: "Active",
  });

  const loadUsers = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/users");
      if (Array.isArray(res.data)) {
        setUsers(res.data);
      }
    } catch (err) {
      console.error("Failed to load users:", err);
      setError(err.response?.data?.detail || "Failed to load user records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const addUser = async (e) => {
    e.preventDefault();
    if (!form.username.trim() || !form.password.trim() || !form.email.trim()) {
      setError("Username, email, and password are required.");
      return;
    }

    if (form.password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");
      setSuccess("");

      await api.post("/users", {
        full_name: form.fullName.trim() || form.username.trim(),
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
        status: form.status,
      });

      setSuccess(`Operator '${form.username}' provisioned successfully.`);
      setForm({
        fullName: "",
        username: "",
        email: "",
        password: "",
        role: "User",
        status: "Active",
      });
      loadUsers();
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to provision operator.");
    } finally {
      setSubmitting(false);
    }
  };

  const toggleStatus = async (user) => {
    const newStatus = user.status === "Active" ? "Suspended" : "Active";
    try {
      await api.put(`/users/${user.id || user._id}`, { status: newStatus });
      setUsers((prev) =>
        prev.map((u) => ((u.id || u._id) === (user.id || user._id) ? { ...u, status: newStatus } : u))
      );
      setSuccess(`Account '${user.username}' status set to ${newStatus}.`);
      setTimeout(() => setSuccess(""), 3000);
    } catch (err) {
      alert(err.response?.data?.detail || "Failed to update account status.");
    }
  };

  const deleteUser = async (id, uname) => {
    if (!window.confirm(`Revoke credentials and permanently delete operator '${uname}'?`)) return;

    try {
      await api.delete(`/users/${id}`);
      setUsers((prev) => prev.filter((u) => (u.id || u._id) !== id));
      setSuccess(`Operator '${uname}' removed successfully.`);
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      alert(err.response?.data?.detail || "Failed to delete operator.");
    }
  };

  return (
    <div className="soc-users-container">
      {/* Hero Header */}
      <div className="soc-users-hero">
        <div className="soc-users-hero-info">
          <div className="soc-users-hero-title">
            <FaUserShield color="var(--accent-cyan)" />
            FORENSIC ACCESS CONTROL & INVESTIGATOR ONBOARDING
          </div>
          <div className="soc-users-hero-desc">
            Manage authorized digital forensics investigators, forensic examiners, and framework administrators with
            role-based access control (RBAC).
          </div>
        </div>

        <div style={{ display: "flex", gap: "10px" }}>
          <span className="soc-table-count-badge">
            {users.length} AUTHORIZED INVESTIGATORS
          </span>
        </div>
      </div>

      {/* Provision User Form */}
      <div className="soc-user-add-panel">
        <div className="soc-user-add-title">
          <FaUserPlus color="var(--accent-cyan)" /> Provision New Forensic Investigator
        </div>

        {error && (
          <div style={{ color: "var(--sev-high)", fontSize: "12px", background: "rgba(244,63,94,0.1)", padding: "8px 12px", borderRadius: "4px" }}>
            {error}
          </div>
        )}
        {success && (
          <div style={{ color: "var(--sev-low)", fontSize: "12px", background: "rgba(34,197,94,0.1)", padding: "8px 12px", borderRadius: "4px" }}>
            {success}
          </div>
        )}

        <form onSubmit={addUser} className="soc-user-form-grid">
          <div className="soc-user-form-group">
            <label>Full Name</label>
            <input
              placeholder="e.g. John Doe"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              required
            />
          </div>

          <div className="soc-user-form-group">
            <label>Operator Handle</label>
            <input
              placeholder="e.g. j.doe"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              required
            />
          </div>

          <div className="soc-user-form-group">
            <label>Email Address</label>
            <input
              type="email"
              placeholder="e.g. j.doe@agency.gov"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </div>

          <div className="soc-user-form-group">
            <label>Password (Min 8 chars)</label>
            <input
              type="password"
              placeholder="••••••••••••"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
          </div>

          <div className="soc-user-form-group">
            <label>Role</label>
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            >
              <option value="Admin">Administrator</option>
              <option value="Investigator">Investigator</option>
              <option value="Analyst">Security Analyst</option>
              <option value="User">Standard User</option>
            </select>
          </div>

          <div className="soc-user-form-group">
            <label>Account Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="Active">Active</option>
              <option value="Inactive">Suspended</option>
            </select>
          </div>

          <button
            type="submit"
            className="soc-btn soc-btn-primary"
            disabled={submitting}
            style={{ height: "38px" }}
          >
            {submitting ? "Provisioning..." : "Provision Account"}
          </button>
        </form>
      </div>

      {/* Users Table */}
      <div className="soc-table-wrapper">
        <div className="soc-table-toolbar">
          <div className="soc-table-title-group">
            <span className="soc-table-title">Authorized Investigators Ledger</span>
            <span className="soc-table-count-badge">{users.length} ACCOUNTS</span>
          </div>
        </div>

        <div className="soc-table-scroll-container">
          <table className="soc-table">
            <thead>
              <tr>
                <th>Investigator</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Registered</th>
                <th>Last Login</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: "center", padding: "30px" }}>
                    <div className="soc-skeleton-block" style={{ width: "200px", margin: "0 auto" }} />
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan="7" className="soc-table-empty">
                    No operator accounts found.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const uid = u.id || u._id;
                  const roleCls =
                    u.role === "Admin" || u.role === "Administrator"
                      ? "soc-role-admin"
                      : u.role === "Investigator"
                      ? "soc-role-investigator"
                      : "soc-role-analyst";

                  const isActive = (u.status || "Active").toLowerCase() === "active";

                  return (
                    <tr key={uid}>
                      <td>
                        <div style={{ display: "flex", flexDirection: "column" }}>
                          <span style={{ fontWeight: 600, color: "var(--text-main)" }}>
                            {u.full_name || u.username}
                          </span>
                          <span className="soc-td-mono" style={{ fontSize: "11px", color: "var(--text-dim)" }}>
                            @{u.username}
                          </span>
                        </div>
                      </td>
                      <td className="soc-td-mono" style={{ fontSize: "12px" }}>
                        {u.email || "-"}
                      </td>
                      <td>
                        <span className={`soc-role-badge ${roleCls}`}>
                          <FaShieldAlt style={{ fontSize: "10px" }} /> {u.role}
                        </span>
                      </td>
                      <td>
                        <button
                          onClick={() => toggleStatus(u)}
                          style={{
                            background: "transparent",
                            border: "none",
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                          }}
                          title={`Click to set ${isActive ? "Suspended" : "Active"}`}
                        >
                          {isActive ? (
                            <span className="soc-status-active">
                              <FaCheckCircle /> ACTIVE
                            </span>
                          ) : (
                            <span className="soc-status-inactive">
                              <FaTimesCircle /> SUSPENDED
                            </span>
                          )}
                        </button>
                      </td>
                      <td className="soc-td-mono" style={{ fontSize: "11px", whiteSpace: "nowrap" }}>
                        {u.created_at || "-"}
                      </td>
                      <td className="soc-td-mono" style={{ fontSize: "11px", whiteSpace: "nowrap" }}>
                        {u.last_login || "Never"}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <button
                          className="soc-btn soc-btn-danger"
                          style={{ padding: "4px 10px", fontSize: "11px" }}
                          onClick={() => deleteUser(uid, u.username)}
                          title="Revoke access and delete account"
                        >
                          <FaTrashAlt /> Revoke
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default UserManagement;
