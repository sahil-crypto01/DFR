import { useState, useEffect, useCallback, useMemo } from "react";
import {
  FaSearch,
  FaTimes,
  FaDownload,
  FaCode,
  FaCopy,
  FaCheck,
  FaFilter,
  FaShieldAlt,
} from "react-icons/fa";
import api from "../services/api";
import "../styles/search.css";
import "../styles/table.css";

const PRESETS = [
  { label: "Deleted Files", keyword: "deleted", cat: "file" },
  { label: "Port 22 (SSH)", keyword: "22", cat: "network" },
  { label: "Port 443 (HTTPS)", keyword: "443", cat: "network" },
  { label: "CMD / PowerShell", keyword: "powershell", cat: "process" },
  { label: "USB Storage", keyword: "storage", cat: "usb" },
  { label: "System Host", keyword: "host", cat: "system" },
];

const CATEGORIES = [
  { id: "all", label: "All Sources" },
  { id: "file", label: "File Events" },
  { id: "process", label: "Processes" },
  { id: "network", label: "Network Sockets" },
  { id: "usb", label: "USB Devices" },
  { id: "system", label: "System Host" },
  { id: "log", label: "Syslog Events" },
  { id: "evidence", label: "Evidence Hashes" },
];

function Search() {
  const [keyword, setKeyword] = useState("");
  const [selectedCat, setSelectedCat] = useState("all");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeModalEvent, setActiveModalEvent] = useState(null);
  const [copiedHash, setCopiedHash] = useState(null);

  const executeSearch = useCallback(async (kw, cat) => {
    setLoading(true);
    try {
      const res = await api.get("/search", {
        params: {
          keyword: kw || "",
          category: cat || "all",
        },
      });
      if (Array.isArray(res.data)) {
        setResults(res.data);
      } else {
        setResults([]);
      }
    } catch (err) {
      console.error("Forensic search error:", err);
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    executeSearch("", "all");
  }, [executeSearch]);

  const handleSearchSubmit = (e) => {
    if (e) e.preventDefault();
    executeSearch(keyword, selectedCat);
  };

  const handlePresetClick = (preset) => {
    setKeyword(preset.keyword);
    setSelectedCat(preset.cat);
    executeSearch(preset.keyword, preset.cat);
  };

  const handleCategoryChange = (catId) => {
    setSelectedCat(catId);
    executeSearch(keyword, catId);
  };

  const handleClear = () => {
    setKeyword("");
    setSelectedCat("all");
    executeSearch("", "all");
  };

  const handleCopy = (text) => {
    navigator.clipboard.writeText(text);
    setCopiedHash(text);
    setTimeout(() => setCopiedHash(null), 2000);
  };

  const exportCSV = () => {
    if (results.length === 0) return;
    const headers = ["Type", "Severity", "Event", "Message", "Path", "SHA256", "Timestamp", "Source"];
    const rows = results.map((r) => [
      `"${r.type || ""}"`,
      `"${r.severity || ""}"`,
      `"${r.event || ""}"`,
      `"${(r.message || "").replace(/"/g, '""')}"`,
      `"${(r.file_path || "").replace(/"/g, '""')}"`,
      `"${r.sha256 || ""}"`,
      `"${r.timestamp || ""}"`,
      `"${r.source || ""}"`,
    ]);
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Forensic_Investigation_Query_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div className="soc-search-container">
      {/* Search Console Header */}
      <div className="soc-search-hero">
        <div className="soc-search-title-row">
          <div>
            <div className="soc-search-title">
              <FaShieldAlt color="var(--accent-cyan)" />
              FORENSIC ARTIFACT SEARCH CONSOLE
            </div>
            <div className="soc-search-desc">
              Execute multi-source correlation queries across file operations, active processes,
              network connections, USB attach history, audit logs, and evidence hashes.
            </div>
          </div>
          {results.length > 0 && (
            <button className="soc-btn soc-btn-outline" onClick={exportCSV}>
              <FaDownload /> Export CSV
            </button>
          )}
        </div>

        {/* Search Input Bar */}
        <form onSubmit={handleSearchSubmit} className="soc-search-input-box">
          <FaSearch color="var(--text-dim)" />
          <input
            type="text"
            placeholder="Search keywords, filenames, IP addresses, PIDs, SHA-256 hashes..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
          {keyword && (
            <button
              type="button"
              className="soc-btn-icon"
              onClick={handleClear}
              title="Clear input"
            >
              <FaTimes />
            </button>
          )}
          <button type="submit" className="soc-btn soc-btn-primary">
            {loading ? "Searching..." : "Search"}
          </button>
        </form>

        {/* Investigation Presets */}
        <div className="soc-search-presets">
          <span className="soc-search-presets-label">Quick Presets:</span>
          {PRESETS.map((p) => (
            <span
              key={p.label}
              className="soc-preset-pill"
              onClick={() => handlePresetClick(p)}
            >
              {p.label}
            </span>
          ))}
        </div>

        {/* Category Filter Tabs */}
        <div className="soc-search-categories">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              className={`soc-cat-tab ${selectedCat === c.id ? "active" : ""}`}
              onClick={() => handleCategoryChange(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Results Table */}
      <div className="soc-table-wrapper">
        <div className="soc-table-toolbar">
          <div className="soc-table-title-group">
            <span className="soc-table-title">Query Results</span>
            <span className="soc-table-count-badge">
              {results.length} RECORD{results.length === 1 ? "" : "S"} FOUND
            </span>
          </div>
        </div>

        <div className="soc-table-scroll-container">
          <table className="soc-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Severity</th>
                <th>Message / Activity</th>
                <th>Target / Path</th>
                <th>SHA-256 Hash</th>
                <th>Timestamp</th>
                <th>Inspect</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: "center", padding: "40px" }}>
                    <div className="soc-skeleton-block" style={{ width: "240px", margin: "0 auto" }} />
                    <div style={{ marginTop: "12px", color: "var(--text-dim)", fontFamily: "var(--font-mono)", fontSize: "12px" }}>
                      Querying forensic telemetry...
                    </div>
                  </td>
                </tr>
              ) : results.length === 0 ? (
                <tr>
                  <td colSpan="7" className="soc-table-empty">
                    No forensic events matched your query. Try broadening your keyword or selecting "All Sources".
                  </td>
                </tr>
              ) : (
                results.map((item, idx) => (
                  <tr key={item.id || idx}>
                    <td>
                      <span className="soc-pill-blue" style={{ fontSize: "11px", fontWeight: 700, fontFamily: "var(--font-mono)" }}>
                        {item.type || "Event"}
                      </span>
                    </td>
                    <td>
                      <span className={`badge-severity badge-${(item.severity || "low").toLowerCase()}`}>
                        {item.severity || "Low"}
                      </span>
                    </td>
                    <td style={{ maxWidth: "280px" }}>
                      <span className="soc-td-mono" style={{ color: "var(--text-main)" }}>
                        {item.message}
                      </span>
                    </td>
                    <td style={{ maxWidth: "240px" }}>
                      <span className="soc-td-mono">
                        {item.file_path || "-"}
                      </span>
                    </td>
                    <td>
                      {item.sha256 ? (
                        <span
                          className="soc-hash-pill"
                          onClick={() => handleCopy(item.sha256)}
                          title="Click to copy full SHA-256"
                        >
                          {copiedHash === item.sha256 ? <FaCheck color="var(--sev-low)" /> : <FaCopy />}
                          <span>{item.sha256.slice(0, 10)}...{item.sha256.slice(-8)}</span>
                        </span>
                      ) : (
                        <span style={{ color: "var(--text-dim)" }}>-</span>
                      )}
                    </td>
                    <td className="soc-td-mono" style={{ whiteSpace: "nowrap" }}>
                      {item.timestamp}
                    </td>
                    <td>
                      <button
                        className="soc-btn soc-btn-outline"
                        style={{ padding: "4px 8px", fontSize: "11px" }}
                        onClick={() => setActiveModalEvent(item)}
                        title="View Raw Forensic Event JSON"
                      >
                        <FaCode /> JSON
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Raw Event JSON Inspector Modal */}
      {activeModalEvent && (
        <div className="soc-json-modal-overlay" onClick={() => setActiveModalEvent(null)}>
          <div className="soc-json-modal" onClick={(e) => e.stopPropagation()}>
            <div className="soc-json-modal-header">
              <span className="soc-json-modal-title">
                FORENSIC ARTIFACT RAW JSON :: {activeModalEvent.type} ({activeModalEvent.id})
              </span>
              <button
                className="soc-btn-icon"
                onClick={() => setActiveModalEvent(null)}
              >
                <FaTimes />
              </button>
            </div>
            <div className="soc-json-modal-body">
              {JSON.stringify(activeModalEvent, null, 2)}
            </div>
            <div className="soc-json-modal-footer">
              <button
                className="soc-btn soc-btn-outline"
                onClick={() => handleCopy(JSON.stringify(activeModalEvent, null, 2))}
              >
                {copiedHash === JSON.stringify(activeModalEvent, null, 2) ? "Copied!" : "Copy JSON"}
              </button>
              <button
                className="soc-btn soc-btn-primary"
                onClick={() => setActiveModalEvent(null)}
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

export default Search;
