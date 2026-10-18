import { useState, useEffect } from "react";
import api from "../services/api";
import "../styles/evidence.css";

function Evidence() {
  const [file, setFile] = useState(null);
  const [hash, setHash] = useState("");
  const [status, setStatus] = useState("");
  const [history, setHistory] = useState([]);

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      const res = await api.get("/evidence-history");
      setHistory(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const generateHash = async () => {
    if (!file) {
      alert("Please choose a file.");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await api.post("/generate-hash", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      setHash(res.data.sha256);
      setStatus("");
      loadHistory();

      alert("SHA-256 Hash Generated Successfully");
    } catch (err) {
      console.error(err);
      alert("Failed to generate hash.");
    }
  };

  const verifyEvidence = async () => {
    if (!file) {
      alert("Please choose a file.");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await api.post("/verify-evidence", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      setStatus(res.data.status);
    } catch (err) {
      console.error(err);
      alert("Verification failed.");
    }
  };

  const copyHash = () => {
    navigator.clipboard.writeText(hash);
    alert("Hash copied to clipboard.");
  };

  return (
    <div className="evidence-container">

      <h1>🔐 Evidence Integrity</h1>

      <div className="evidence-card">

        <input
          type="file"
          onChange={(e) => setFile(e.target.files[0])}
        />

        <button onClick={generateHash}>
          Generate SHA-256
        </button>

        {hash && (
          <>
            <h3>SHA-256 Hash</h3>

            <textarea
              readOnly
              value={hash}
              rows="4"
            />

            <button onClick={copyHash}>
              📋 Copy Hash
            </button>
          </>
        )}

        <button onClick={verifyEvidence}>
          Verify Evidence
        </button>

        {status && (
          <div
            className={
              status === "Verified"
                ? "verified"
                : status === "Tampered"
                ? "tampered"
                : "notfound"
            }
          >
            {status}
          </div>
        )}

      </div>

      <div className="evidence-card">

        <h2>Evidence History</h2>

        <table className="history-table">

          <thead>

            <tr>

              <th>Filename</th>

              <th>SHA-256</th>

              <th>Date</th>

            </tr>

          </thead>

          <tbody>

            {history.length === 0 ? (
              <tr>
                <td colSpan="3">No Evidence Available</td>
              </tr>
            ) : (
              history.map((item) => (
                <tr key={item._id}>
                  <td>{item.filename}</td>
                  <td>{item.sha256.substring(0, 20)}...</td>
                  <td>{item.created_at}</td>
                </tr>
              ))
            )}

          </tbody>

        </table>

      </div>

    </div>
  );
}

export default Evidence;