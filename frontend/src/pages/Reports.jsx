import { useState } from "react";
import {
  FaFilePdf,
  FaFileCsv,
  FaShieldAlt,
  FaCheckCircle,
  FaDownload,
  FaSpinner,
  FaExclamationTriangle,
} from "react-icons/fa";
import api from "../services/api";
import "../styles/reports.css";

function exportToCsv(filename, rows) {
  if (!rows || !rows.length) {
    alert("No data available to export.");
    return;
  }
  const separator = ",";
  const keys = Object.keys(rows[0]);
  const csvContent =
    keys.join(separator) +
    "\n" +
    rows
      .map((row) => {
        return keys
          .map((k) => {
            let cell = row[k] === null || row[k] === undefined ? "" : String(row[k]);
            cell = cell.replace(/"/g, '""');
            if (cell.search(/("|,|\n)/g) >= 0) cell = `"${cell}"`;
            return cell;
          })
          .join(separator);
      })
      .join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.setAttribute("href", url);
  link.setAttribute("download", filename);
  link.style.visibility = "hidden";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function Reports() {
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [loadingExport, setLoadingExport] = useState(null);
  const [reportError, setReportError] = useState("");

  const generateReport = async () => {
    try {
      setLoadingPdf(true);
      setReportError("");

      const response = await api.get("/generate-report", {
        responseType: "blob",
      });

      const url = window.URL.createObjectURL(new Blob([response.data], { type: "application/pdf" }));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute(
        "download",
        `DFRF_Forensic_Readiness_Report_${new Date().toISOString().slice(0, 10)}.pdf`
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Report generation failed:", err);
      setReportError("Failed to generate PDF report from server. Please verify backend service.");
    } finally {
      setLoadingPdf(false);
    }
  };

  const handleCsvExport = async (type, endpoint, filename) => {
    try {
      setLoadingExport(type);
      const res = await api.get(endpoint);
      if (Array.isArray(res.data) && res.data.length > 0) {
        // Strip mongo internal properties or flatten
        const cleaned = res.data.map((item) => {
          const { _id, ...rest } = item;
          return { id: _id ? String(_id) : undefined, ...rest };
        });
        exportToCsv(filename, cleaned);
      } else {
        alert(`No records found for ${type} to export.`);
      }
    } catch (err) {
      console.error(`Export failed for ${type}:`, err);
      alert(`Failed to fetch ${type} for export.`);
    } finally {
      setLoadingExport(null);
    }
  };

  return (
    <div className="soc-reports-container">
      {/* Hero Card */}
      <div className="soc-reports-hero">
        <div className="soc-reports-hero-info">
          <div className="soc-reports-hero-title">
            <FaShieldAlt color="var(--accent-cyan)" />
            OFFICIAL DIGITAL FORENSIC AUDIT & EVIDENCE REPORTS
          </div>
          <div className="soc-reports-hero-desc">
            Generate verifiable, courtroom-ready forensic investigation reports containing executive summaries,
            file system events, process activity logs, socket connections, and cryptographic SHA-256 evidence ledgers.
          </div>
          {reportError && (
            <div style={{ color: "var(--sev-high)", fontSize: "12px", display: "flex", alignItems: "center", gap: "6px" }}>
              <FaExclamationTriangle /> {reportError}
            </div>
          )}
        </div>

        <button
          className="soc-btn soc-btn-primary"
          style={{ padding: "12px 24px", fontSize: "14px" }}
          onClick={generateReport}
          disabled={loadingPdf}
        >
          {loadingPdf ? (
            <>
              <FaSpinner className="spin" /> Generating PDF...
            </>
          ) : (
            <>
              <FaFilePdf /> Generate Official PDF Report
            </>
          )}
        </button>
      </div>

      {/* Manifest Cards */}
      <div className="soc-report-manifest-grid">
        <div className="soc-manifest-card">
          <div className="soc-manifest-header">
            <FaCheckCircle color="var(--sev-low)" /> Forensic Scope & Coverage
          </div>
          <ul className="soc-manifest-list">
            <li className="soc-manifest-item">
              <span>File Integrity & Change Events</span>
              <span className="soc-manifest-check">Included</span>
            </li>
            <li className="soc-manifest-item">
              <span>Process Tree & CPU/RAM Usage</span>
              <span className="soc-manifest-check">Included</span>
            </li>
            <li className="soc-manifest-item">
              <span>Network Sockets & Remote Endpoints</span>
              <span className="soc-manifest-check">Included</span>
            </li>
            <li className="soc-manifest-item">
              <span>Removable USB Device Attaches</span>
              <span className="soc-manifest-check">Included</span>
            </li>
            <li className="soc-manifest-item">
              <span>System Host Platform Metrics</span>
              <span className="soc-manifest-check">Included</span>
            </li>
          </ul>
        </div>

        <div className="soc-manifest-card">
          <div className="soc-manifest-header">
            <FaCheckCircle color="var(--sev-low)" /> Chain of Custody & Evidence
          </div>
          <ul className="soc-manifest-list">
            <li className="soc-manifest-item">
              <span>Cryptographic SHA-256 Checksums</span>
              <span className="soc-manifest-check">Verified</span>
            </li>
            <li className="soc-manifest-item">
              <span>ISO-8601 Timestamps</span>
              <span className="soc-manifest-check">Enforced</span>
            </li>
            <li className="soc-manifest-item">
              <span>Host Machine & Environment Metadata</span>
              <span className="soc-manifest-check">Recorded</span>
            </li>
            <li className="soc-manifest-item">
              <span>Security Event Threat Classification</span>
              <span className="soc-manifest-check">Classified</span>
            </li>
            <li className="soc-manifest-item">
              <span>Forensic Analyst Audit Trail</span>
              <span className="soc-manifest-check">Maintained</span>
            </li>
          </ul>
        </div>
      </div>

      {/* Forensic Datasets Export Section */}
      <div style={{ marginTop: "10px" }}>
        <h3
          style={{
            fontSize: "14px",
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            color: "var(--text-main)",
            fontFamily: "var(--font-mono)",
            marginBottom: "12px",
          }}
        >
          Raw Forensic Telemetry Exports (.CSV)
        </h3>

        <div className="soc-export-grid">
          <div className="soc-export-card">
            <div className="soc-export-info">
              <h4>File Events Ledger</h4>
              <p>Download full history of file creations, modifications, deletions, and moves with hashes.</p>
            </div>
            <button
              className="soc-btn soc-btn-outline"
              disabled={loadingExport === "file"}
              onClick={() => handleCsvExport("file", "/file-events", `File_Events_${Date.now()}.csv`)}
            >
              {loadingExport === "file" ? <FaSpinner className="spin" /> : <FaDownload />} Export Files CSV
            </button>
          </div>

          <div className="soc-export-card">
            <div className="soc-export-info">
              <h4>Process Execution Telemetry</h4>
              <p>Active and recorded processes, PID mappings, CPU and memory footprint, and risk assessments.</p>
            </div>
            <button
              className="soc-btn soc-btn-outline"
              disabled={loadingExport === "process"}
              onClick={() => handleCsvExport("process", "/process-events", `Process_Events_${Date.now()}.csv`)}
            >
              {loadingExport === "process" ? <FaSpinner className="spin" /> : <FaDownload />} Export Process CSV
            </button>
          </div>

          <div className="soc-export-card">
            <div className="soc-export-info">
              <h4>Network Socket Connections</h4>
              <p>Socket connection history, local and remote IP addresses, ports, protocol types, and status.</p>
            </div>
            <button
              className="soc-btn soc-btn-outline"
              disabled={loadingExport === "network"}
              onClick={() => handleCsvExport("network", "/network-events", `Network_Events_${Date.now()}.csv`)}
            >
              {loadingExport === "network" ? <FaSpinner className="spin" /> : <FaDownload />} Export Network CSV
            </button>
          </div>

          <div className="soc-export-card">
            <div className="soc-export-info">
              <h4>Evidence Integrity Ledger</h4>
              <p>Cryptographic catalog of all registered artifacts, filenames, file sizes, and SHA-256 hashes.</p>
            </div>
            <button
              className="soc-btn soc-btn-outline"
              disabled={loadingExport === "evidence"}
              onClick={() => handleCsvExport("evidence", "/evidence", `Evidence_Ledger_${Date.now()}.csv`)}
            >
              {loadingExport === "evidence" ? <FaSpinner className="spin" /> : <FaDownload />} Export Evidence CSV
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Reports;
