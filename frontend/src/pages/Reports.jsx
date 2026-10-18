import { useState } from "react";
import api from "../services/api";
import "../styles/reports.css";

function Reports() {
  const [loading, setLoading] = useState(false);

  const generateReport = async () => {
    try {
      setLoading(true);

      const response = await api.get("/generate-report", {
  responseType: "blob",
});
      const url = window.URL.createObjectURL(
        new Blob([response.data])
      );

      const link = document.createElement("a");

      link.href = url;
      link.setAttribute(
        "download",
        `Digital_Forensic_Report_${new Date().getTime()}.pdf`
      );

      document.body.appendChild(link);

      link.click();

      link.remove();

    } catch (err) {
      console.error(err);
      alert("Failed to generate report.");
    }

    setLoading(false);
  };

  return (
    <div className="reports-page">

      <h1>📄 Digital Forensic Reports</h1>

      <p>
        Generate investigation reports containing
        forensic event summaries and evidence details.
      </p>

      <div className="report-card">

        <h2>Generate Report</h2>

        <p>
          Create a PDF report of all collected forensic
          evidence and monitoring events.
        </p>

        <button
          onClick={generateReport}
          disabled={loading}
        >
          {loading
            ? "Generating..."
            : "📄 Generate PDF Report"}
        </button>

      </div>

      <div className="info-grid">

        <div className="info-box">
          <h3>Included</h3>

          <ul>
            <li>✔ File Events</li>
            <li>✔ System Events</li>
            <li>✔ Network Events</li>
            <li>✔ USB Events</li>
            <li>✔ Log Events</li>
          </ul>
        </div>

        <div className="info-box">
          <h3>Evidence</h3>

          <ul>
            <li>✔ SHA-256 Hashes</li>
            <li>✔ Verification Status</li>
            <li>✔ Collection Time</li>
            <li>✔ Event Summary</li>
          </ul>
        </div>

      </div>

    </div>
  );
}

export default Reports;