import { useEffect, useState, useCallback } from "react";
import {
  FaUserShield,
  FaUserPlus,
  FaTrashAlt,
  FaShieldAlt,
  FaCheckCircle,
  FaTimesCircle,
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
    username: "",
    password: "",
    role: "Investigator",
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
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const addUser = async (e) => {
    e.preventDefault();
    if (!form.username.trim() || !form.password.trim()) {
      setError("Username and password are required.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");
      setSuccess("");

      await api.post("/users", form);

      setSuccess(`Operator ${form.username} provisioned successfully.`);
      setForm({
        username: "",
        password: "",
        role: "Investigator",
        status: "Active",
      });
      loadUsers();
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to provision user.");
    } finally {
      setSubmitting(false);
    }
  };

  const deleteUser = async (id, uname) => {
    if (!window.confirm(`Revoke credentials and delete account '${uname}'?`)) return;

    try {
      await api.delete(`/users/${id}`);
      setUsers((prev) => prev.filter((u) => u._id !== id));
      setSuccess(`Account '${uname}' deleted successfully.`);
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      alert(err.response?.data?.detail || "Failed to delete user.");
    }
  };

  return (
    <div className="soc-users-container">
      {/* Hero Header */}
      <div className="soc-users-hero">
        <div className="soc-users-hero-info">
          <div className="soc-users-hero-title">
            <FaUserShield color="var(--accent-cyan)" />
            SOC ACCESS CONTROL & ANALYST PROVISIONING
          </div>
          <div className="soc-users-hero-desc">
            Manage authorized digital forensics investigators, SOC tier analysts, and framework administrators with
            role-based access control (RBAC).
          </div>
        </div>

        <div style={{ display: "flex", gap: "10px" }}>
          <span className="soc-table-count-badge">
            {users.length} AUTHORIZED OPERATORS
          </span>
        </div>
      </div>

      {/* Provision User Form */}
      <div className="soc-user-add-panel">
        <div className="soc-user-add-title">
          <FaUserPlus color="var(--accent-cyan)" /> Provision New Security Operator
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
            <label>Operator Username</label>
            <input
              placeholder="e.g. j.doe"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              required
            />
          </div>

          <div className="soc-user-form-group">
            <label>Access Password</label>
            <input
              type="password"
              placeholder="••••••••••••"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
          </div>

          <div className="soc-user-form-group">
            <label>Assigned Role</label>
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            >
              <option value="Administrator">Administrator</option>
              <option value="Investigator">Investigator</option>
              <option value="Analyst">Security Analyst</option>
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
            <span className="soc-table-title">Authorized Operators Ledger</span>
            <span className="soc-table-count-badge">{users.length} ACCOUNTS</span>
          </div>
        </div>

        <div className="soc-table-scroll-container">
          <table className="soc-table">
            <thead>
              <tr>
                <th>Username</th>
                <th>Assigned Role</th>
                <th>Account Status</th>
                <th style={{ textAlign: "right" }}>Revocation</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="4" style={{ textAlign: "center", padding: "30px" }}>
                    <div className="soc-skeleton-block" style={{ width: "200px", margin: "0 auto" }} />
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan="4" className="soc-table-empty">
                    No operator accounts found.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const roleCls =
                    u.role === "Administrator"
                      ? "soc-role-admin"
                      : u.role === "Investigator"
                      ? "soc-role-investigator"
                      : "soc-role-analyst";

                  const isActive = (u.status || "Active").toLowerCase() === "active";

                  return (
                    <tr key={u._id}>
                      <td className="soc-td-mono" style={{ fontWeight: 600, color: "var(--text-main)" }}>
                        {u.username}
                      </td>
                      <td>
                        <span className={`soc-role-badge ${roleCls}`}>
                          <FaShieldAlt style={{ fontSize: "10px" }} /> {u.role}
                        </span>
                      </td>
                      <td>
                        {isActive ? (
                          <span className="soc-status-active">
                            <FaCheckCircle /> ACTIVE
                          </span>
                        ) : (
                          <span className="soc-status-inactive">
                            <FaTimesCircle /> SUSPENDED
                          </span>
                        )}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <button
                          className="soc-btn soc-btn-danger"
                          style={{ padding: "4px 10px", fontSize: "11px" }}
                          onClick={() => deleteUser(u._id, u.username)}
                          title="Revoke access and delete"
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
