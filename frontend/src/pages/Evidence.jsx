import { useState, useEffect, useMemo, useRef } from "react";
import {
  FaFingerprint,
  FaFileAlt,
  FaCheckCircle,
  FaExclamationTriangle,
  FaCopy,
  FaCheck,
  FaShieldAlt,
  FaDownload,
  FaSearch,
  FaTimes,
  FaInfoCircle
} from "react-icons/fa";
import api from "../services/api";
import "../styles/evidence.css";
import "../styles/table.css";

function Evidence() {
  const [file, setFile] = useState(null);
  const [hash, setHash] = useState("");
  const [status, setStatus] = useState("");
  const [verificationDetails, setVerificationDetails] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [copiedHash, setCopiedHash] = useState(false);
  const [copiedRowHash, setCopiedRowHash] = useState(null);
  const [selectedEvidence, setSelectedEvidence] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      setHistoryLoading(true);
      const res = await api.get("/evidence-history");
      if (Array.isArray(res.data)) {
        setHistory(res.data);
      }
    } catch (err) {
      console.error("Failed to load evidence history:", err);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setHash("");
      setStatus("");
      setVerificationDetails(null);
    }
  };

  const generateHash = async () => {
    if (!file) {
      alert("Please select a file artifact first.");
      return;
    }

    setLoading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await api.post("/generate-hash", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setHash(res.data.sha256);
      setStatus("");
      setVerificationDetails(null);
      await loadHistory();
    } catch (err) {
      console.error(err);
      alert("Failed to generate cryptographic hash.");
    } finally {
      setLoading(false);
    }
  };

  const verifyEvidence = async () => {
    if (!file) {
      alert("Please select a file artifact first.");
      return;
    }

    setLoading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await api.post("/verify-evidence", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setStatus(res.data.status);
      setVerificationDetails(res.data);
    } catch (err) {
      console.error(err);
      alert("Cryptographic verification failed.");
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text, isRow = false, rowId = null) => {
    navigator.clipboard.writeText(text);
    if (isRow) {
      setCopiedRowHash(rowId);
      setTimeout(() => setCopiedRowHash(null), 2000);
    } else {
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 2000);
    }
  };

  const exportEvidenceCSV = () => {
    if (!history.length) return;
    const headers = ["Evidence_ID", "Filename", "SHA256_Hash", "Created_At"];
    const rows = history.map((item) => [
      `"${item._id}"`,
      `"${item.filename}"`,
      `"${item.sha256}"`,
      `"${item.created_at}"`,
    ]);
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `DFRF_Evidence_Vault_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredHistory = useMemo(() => {
    if (!searchTerm.trim()) return history;
    const q = searchTerm.toLowerCase();
    return history.filter(
      (item) =>
        (item.filename && item.filename.toLowerCase().includes(q)) ||
        (item.sha256 && item.sha256.toLowerCase().includes(q)) ||
        (item._id && item._id.toLowerCase().includes(q))
    );
  }, [history, searchTerm]);

  return (
    <div className="soc-evidence-container">
      {/* Header */}
      <div className="soc-page-header">
        <div className="soc-page-header-title">
          <h1>
            <FaFingerprint style={{ color: "var(--accent-cyan)" }} />
            DIGITAL EVIDENCE VAULT & INTEGRITY STATION
          </h1>
          <p>
            Cryptographic SHA-256 Verification, Artifact Ledger & Chain-of-Custody Hashing
          </p>
        </div>

        <div className="soc-page-header-actions">
          <button className="btn-soc-secondary" onClick={exportEvidenceCSV} title="Export Vault Ledger as CSV">
            <FaDownload />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Evidence KPI Banner */}
      <div className="soc-evidence-metrics-grid">
        <div className="soc-stat-card" style={{ "--card-accent": "var(--accent-cyan)", cursor: "default" }}>
          <div className="soc-card-header">
            <span className="soc-card-title">VAULT ARTIFACTS</span>
            <span className="soc-card-status-badge">STORED</span>
          </div>
          <div className="soc-card-metric">{history.length}</div>
          <div className="soc-card-footer">
            <span className="soc-card-updated">Total Registered Hashes</span>
          </div>
        </div>

        <div className="soc-stat-card" style={{ "--card-accent": "var(--sev-low)", cursor: "default" }}>
          <div className="soc-card-header">
            <span className="soc-card-title">HASH ALGORITHM</span>
            <span className="soc-card-status-badge">FIPS 180-4</span>
          </div>
          <div className="soc-card-metric" style={{ fontSize: "20px", marginTop: "12px" }}>
            SHA-256 (256-BIT)
          </div>
          <div className="soc-card-footer">
            <span className="soc-card-updated">Cryptographic Standard</span>
          </div>
        </div>

        <div className="soc-stat-card" style={{ "--card-accent": "var(--accent-purple)", cursor: "default" }}>
          <div className="soc-card-header">
            <span className="soc-card-title">INTEGRITY STATUS</span>
            <span className="soc-card-status-badge">ACTIVE</span>
          </div>
          <div className="soc-card-metric" style={{ fontSize: "20px", marginTop: "12px" }}>
            {status === "Verified" ? "AUTHENTIC" : status === "Tampered" ? "TAMPERED" : "READY"}
          </div>
          <div className="soc-card-footer">
            <span className="soc-card-updated">Verification Engine</span>
          </div>
        </div>
      </div>

      {/* Main Workstation: Hashing Console (Left) + Ledger Table (Right) */}
      <div className="soc-evidence-workstation">
        {/* Left: Cryptographic Hashing Station */}
        <div className="soc-hashing-card">
          <div className="soc-panel-header">
            <span className="soc-panel-title">
              <FaShieldAlt style={{ color: "var(--accent-cyan)" }} />
              CRYPTOGRAPHIC HASHING CONSOLE
            </span>
            <span className="soc-table-count-badge">EVIDENCE VERIFIER</span>
          </div>

          {/* Hidden file input */}
          <input
            type="file"
            ref={fileInputRef}
            style={{ display: "none" }}
            onChange={handleFileChange}
          />

          {/* Drag & Drop Visual Zone */}
          <div className="soc-dropzone" onClick={() => fileInputRef.current.click()}>
            <FaFileAlt className="soc-dropzone-icon" />
            <span className="soc-dropzone-text">
              {file ? file.name : "Click to select or drag evidence artifact"}
            </span>
            <span className="soc-dropzone-sub">
              {file
                ? `${(file.size / 1024).toFixed(1)} KB • ${file.type || "binary"}`
                : "Supports all digital forensic files, disk images & memory dumps"}
            </span>
          </div>

          {/* Action Buttons */}
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button
              className="btn-soc-primary"
              onClick={generateHash}
              disabled={loading || !file}
              style={{ flex: 1 }}
            >
              <FaFingerprint />
              <span>{loading ? "Computing..." : "Generate & Store SHA-256"}</span>
            </button>

            <button
              className="btn-soc-secondary"
              onClick={verifyEvidence}
              disabled={loading || !file}
              style={{ flex: 1 }}
            >
              <FaCheckCircle />
              <span>{loading ? "Verifying..." : "Verify Authenticity"}</span>
            </button>
          </div>

          {/* Generated Hash Box */}
          {hash && (
            <div className="soc-hash-output-box">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <label>GENERATED SHA-256 SIGNATURE</label>
                <button
                  className="soc-hash-pill"
                  onClick={() => copyToClipboard(hash)}
                  title="Copy Hash"
                >
                  {copiedHash ? <FaCheck color="var(--sev-low)" /> : <FaCopy />}
                  <span>{copiedHash ? "COPIED" : "COPY HASH"}</span>
                </button>
              </div>
              <textarea className="soc-hash-textarea" readOnly value={hash} />
            </div>
          )}

          {/* Verification Result Banner */}
          {status && (
            <div
              className={`soc-verify-result-banner ${
                status === "Verified"
                  ? "verified"
                  : status === "Tampered"
                  ? "tampered"
                  : "notfound"
              }`}
            >
              <div className="soc-verify-title">
                {status === "Verified" && "✔ AUTHENTIC EVIDENCE ARTIFACT"}
                {status === "Tampered" && "✖ CRITICAL: INTEGRITY VIOLATION DETECTED"}
                {status === "Not Found" && "⚠ UNREGISTERED EVIDENCE ARTIFACT"}
              </div>
              <div>{verificationDetails?.message}</div>

              {status === "Tampered" && verificationDetails && (
                <div style={{ marginTop: "8px", fontSize: "11px", fontFamily: "var(--font-mono)" }}>
                  <div>Stored Hash: {verificationDetails.stored_hash}</div>
                  <div>Current Hash: {verificationDetails.current_hash}</div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Digital Evidence Vault Ledger */}
        <div className="soc-table-wrapper">
          <div className="soc-table-toolbar">
            <div className="soc-table-title-group">
              <span className="soc-table-title">EVIDENCE VAULT LEDGER</span>
              <span className="soc-table-count-badge">
                {filteredHistory.length} ENTRIES
              </span>
            </div>

            <div className="soc-table-actions">
              <div className="soc-table-search">
                <FaSearch className="soc-table-search-icon" />
                <input
                  type="text"
                  placeholder="Filter vault..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="soc-table-scroll">
            <table className="soc-table">
              <thead>
                <tr>
                  <th>EVIDENCE ID</th>
                  <th>FILENAME</th>
                  <th>SHA-256 HASH</th>
                  <th>INGESTION TIMESTAMP</th>
                  <th>ACTION</th>
                </tr>
              </thead>

              <tbody>
                {historyLoading ? (
                  <tr>
                    <td colSpan={5}>
                      <div className="soc-loading-state">
                        <div className="soc-skeleton" style={{ height: "24px" }}></div>
                        <div className="soc-skeleton" style={{ height: "24px" }}></div>
                      </div>
                    </td>
                  </tr>
                ) : filteredHistory.length === 0 ? (
                  <tr>
                    <td colSpan={5}>
                      <div className="soc-empty-state">
                        <FaFingerprint className="soc-empty-icon" />
                        <span className="soc-empty-title">Evidence Vault Empty</span>
                        <span className="soc-empty-desc">
                          {searchTerm
                            ? `No records found matching "${searchTerm}".`
                            : "Upload a file artifact above to store its cryptographic hash in the vault."}
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredHistory.map((item) => (
                    <tr key={item._id}>
                      <td className="soc-td-mono" style={{ color: "var(--accent-cyan)" }}>
                        {item._id.slice(-8)}
                      </td>
                      <td style={{ fontWeight: 600 }}>{item.filename}</td>
                      <td>
                        <span
                          className="soc-hash-pill"
                          onClick={() => copyToClipboard(item.sha256, true, item._id)}
                          title="Click to copy full SHA-256 hash"
                        >
                          {copiedRowHash === item._id ? <FaCheck color="var(--sev-low)" /> : <FaCopy />}
                          <span>{item.sha256.slice(0, 10)}...{item.sha256.slice(-8)}</span>
                        </span>
                      </td>
                      <td className="soc-td-mono" style={{ color: "var(--text-dim)" }}>
                        {item.created_at}
                      </td>
                      <td>
                        <button
                          className="soc-filter-pill-btn"
                          onClick={() => setSelectedEvidence(item)}
                          title="View forensic details"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Evidence Details Modal */}
      {selectedEvidence && (
        <div className="soc-modal-overlay" onClick={() => setSelectedEvidence(null)}>
          <div className="soc-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="soc-modal-header">
              <h3>
                <FaInfoCircle style={{ color: "var(--accent-cyan)" }} />
                FORENSIC EVIDENCE ARTIFACT DETAILS
              </h3>
              <button
                className="soc-sidebar-collapse-btn"
                onClick={() => setSelectedEvidence(null)}
              >
                <FaTimes />
              </button>
            </div>

            <div className="soc-modal-body">
              <div>
                <span className="soc-host-key">EVIDENCE OBJECT ID:</span>
                <div className="soc-td-mono" style={{ color: "var(--accent-cyan)", marginTop: "4px" }}>
                  {selectedEvidence._id}
                </div>
              </div>

              <div>
                <span className="soc-host-key">FILE NAME:</span>
                <div style={{ color: "var(--text-main)", fontWeight: 700, marginTop: "4px" }}>
                  {selectedEvidence.filename}
                </div>
              </div>

              <div>
                <span className="soc-host-key">FULL SHA-256 HASH:</span>
                <div
                  className="soc-td-mono"
                  style={{
                    background: "var(--bg-input)",
                    padding: "10px",
                    borderRadius: "4px",
                    wordBreak: "break-all",
                    marginTop: "4px",
                    color: "var(--accent-cyan)",
                    border: "1px solid var(--border-card)",
                  }}
                >
                  {selectedEvidence.sha256}
                </div>
              </div>

              <div>
                <span className="soc-host-key">COLLECTION TIMESTAMP:</span>
                <div className="soc-td-mono" style={{ color: "var(--text-dim)", marginTop: "4px" }}>
                  {selectedEvidence.created_at}
                </div>
              </div>

              <div>
                <span className="soc-host-key">VERIFICATION PROTOCOL:</span>
                <div style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "4px" }}>
                  SHA-256 cryptographic digest calculated at ingestion and stored in MongoDB Atlas evidence ledger.
                </div>
              </div>
            </div>

            <div className="soc-modal-footer">
              <button
                className="btn-soc-secondary"
                onClick={() => copyToClipboard(selectedEvidence.sha256)}
              >
                <FaCopy />
                <span>Copy Hash</span>
              </button>
              <button
                className="btn-soc-primary"
                onClick={() => setSelectedEvidence(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Evidence;
