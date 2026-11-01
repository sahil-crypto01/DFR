import { useState, useMemo } from "react";
import { FaSearch, FaSyncAlt, FaCopy, FaCheck, FaDatabase } from "react-icons/fa";
import "../styles/table.css";

function isSha256Hash(val) {
  if (typeof val !== "string") return false;
  const clean = val.trim();
  return clean.length === 64 && /^[0-9a-fA-F]{64}$/.test(clean);
}

function renderCellContent(value, onCopy, copiedVal) {
  if (value === null || value === undefined || value === "") {
    return <span style={{ color: "var(--text-dim)" }}>-</span>;
  }

  const str = String(value);

  // If it's a SHA-256 hash
  if (isSha256Hash(str)) {
    const isCopied = copiedVal === str;
    return (
      <span
        className="soc-hash-pill"
        onClick={() => onCopy(str)}
        title="Click to copy full SHA-256 hash"
      >
        {isCopied ? <FaCheck color="var(--sev-low)" /> : <FaCopy />}
        <span>{str.slice(0, 10)}...{str.slice(-8)}</span>
      </span>
    );
  }

  // If it's a known risk or event badge
  const upper = str.toUpperCase();
  if (["CRITICAL", "HIGH", "MEDIUM", "LOW"].includes(upper)) {
    return <span className={`badge-severity badge-${upper.toLowerCase()}`}>{upper}</span>;
  }
  if (["CREATED", "MODIFIED", "DELETED", "MOVED", "CONNECTED", "REMOVED"].includes(upper)) {
    const tone =
      upper === "DELETED" || upper === "REMOVED"
        ? "high"
        : upper === "CREATED" || upper === "CONNECTED"
        ? "low"
        : "medium";
    return <span className={`badge-severity badge-${tone}`}>{upper}</span>;
  }

  // Monospace if number, timestamp, path, or IP
  if (/^\d+(\.\d+)?%?$/.test(str) || /^\d{4}-\d{2}-\d{2}/.test(str) || str.includes(":\\") || str.includes("/")) {
    return <span className="soc-td-mono">{str}</span>;
  }

  return str;
}

function DataTable({
  title,
  columns = [],
  data = [],
  loading = false,
  onRefresh,
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const [copiedValue, setCopiedValue] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const handleCopy = (text) => {
    navigator.clipboard.writeText(text);
    setCopiedValue(text);
    setTimeout(() => setCopiedValue(null), 2000);
  };

  const filteredData = useMemo(() => {
    if (!searchTerm.trim()) return data;
    const q = searchTerm.toLowerCase();
    return data.filter((row) =>
      Object.values(row).some((val) =>
        String(val ?? "").toLowerCase().includes(q)
      )
    );
  }, [data, searchTerm]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filteredData.length / pageSize));
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredData.slice(start, start + pageSize);
  }, [filteredData, currentPage, pageSize]);

  return (
    <div className="soc-table-wrapper">
      {/* Table Toolbar */}
      <div className="soc-table-toolbar">
        <div className="soc-table-title-group">
          <span className="soc-table-title">{title}</span>
          <span className="soc-table-count-badge">
            {filteredData.length.toLocaleString()} RECORDS
          </span>
        </div>

        <div className="soc-table-actions">
          <div className="soc-table-search">
            <FaSearch className="soc-table-search-icon" />
            <input
              type="text"
              placeholder="Search records..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>

          {onRefresh && (
            <button
              className="btn-soc-secondary"
              onClick={onRefresh}
              title="Refresh Telemetry"
              disabled={loading}
            >
              <FaSyncAlt style={{ animation: loading ? "spin 1s linear infinite" : "none" }} />
              <span>Sync</span>
            </button>
          )}
        </div>
      </div>

      {/* Table Scroll Area */}
      <div className="soc-table-scroll">
        <table className="soc-table">
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col}>{col}</th>
              ))}
            </tr>
          </thead>

          <tbody>
            {loading && data.length === 0 ? (
              <tr>
                <td colSpan={columns.length}>
                  <div className="soc-loading-state">
                    <div className="soc-skeleton" style={{ height: "24px" }}></div>
                    <div className="soc-skeleton" style={{ height: "24px" }}></div>
                    <div className="soc-skeleton" style={{ height: "24px" }}></div>
                  </div>
                </td>
              </tr>
            ) : paginatedData.length === 0 ? (
              <tr>
                <td colSpan={columns.length}>
                  <div className="soc-empty-state">
                    <FaDatabase className="soc-empty-icon" />
                    <span className="soc-empty-title">No Forensic Records Found</span>
                    <span className="soc-empty-desc">
                      {searchTerm
                        ? `No telemetry matching query "${searchTerm}".`
                        : "No events recorded in this module yet."}
                    </span>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedData.map((row, rIdx) => (
                <tr key={rIdx}>
                  {columns.map((col, cIdx) => (
                    <td key={cIdx}>
                      {renderCellContent(row[col], handleCopy, copiedValue)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {!loading && filteredData.length > 0 && (
        <div className="soc-table-pagination">
          <div>
            Showing {(currentPage - 1) * pageSize + 1} to{" "}
            {Math.min(currentPage * pageSize, filteredData.length)} of{" "}
            {filteredData.length} records
          </div>

          <div className="soc-pagination-actions">
            <label style={{ marginRight: "8px", fontSize: "11px" }}>
              Rows per page:
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="soc-filter-pill-btn"
                style={{ marginLeft: "6px", background: "var(--bg-input)" }}
              >
                <option value={10}>10</option>
                <option value={15}>15</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </label>

            <button
              className="soc-filter-pill-btn"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            >
              Prev
            </button>
            <span>
              {currentPage} / {totalPages}
            </span>
            <button
              className="soc-filter-pill-btn"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default DataTable;
