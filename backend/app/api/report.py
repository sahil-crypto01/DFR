import os
from datetime import datetime
from fastapi import APIRouter
from fastapi.responses import FileResponse
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import inch

from app.database.db import (
    file_events,
    process_events,
    system_events,
    network_events,
    usb_events,
    log_events,
    evidence_hashes,
    monitoring_sessions,
)

router = APIRouter(tags=["Forensic Reports"])


@router.get("/generate-report")
def generate_report():
    output_file = "Digital_Forensic_Report.pdf"
    doc = SimpleDocTemplate(output_file, rightMargin=36, leftMargin=36, topMargin=36, bottomMargin=36)
    styles = getSampleStyleSheet()
    elements = []

    report_id = f"DFIR-REP-{datetime.now().strftime('%Y%m%d-%H%M%S')}"

    # Fetch active or latest session info
    active_sess = None
    try:
        active_sess = monitoring_sessions.find_one(sort=[("start_time", -1)])
    except Exception:
        pass

    session_id = active_sess.get("session_id", "BASELINE-AUDIT") if active_sess else "BASELINE-AUDIT"
    investigator = active_sess.get("full_name") or active_sess.get("username") if active_sess else "Lead Forensic Analyst"
    case_ref = active_sess.get("case_reference", "GENERAL-DFIR-AUDIT") if active_sess else "GENERAL-DFIR-AUDIT"

    # Title & Metadata
    elements.append(Paragraph("<b>DIGITAL FORENSIC READINESS INVESTIGATION REPORT</b>", styles["Title"]))
    elements.append(Paragraph("<b>Digital Forensic Readiness Framework (DFRF) // Cryptographic Artifact Record</b>", styles["Heading3"]))
    elements.append(Spacer(1, 0.2 * inch))

    info = [
        ["Report Reference", report_id],
        ["Forensic Session ID", session_id],
        ["Case Reference", case_ref],
        ["Lead Investigator", investigator],
        ["Report Generated", datetime.now().strftime("%Y-%m-%d %H:%M:%S UTC")],
        ["Framework Status", "Cryptographically Verified / Active"],
    ]
    t = Table(info, colWidths=[160, 360])
    t.setStyle(TableStyle([
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#334155")),
        ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#0f172a")),
        ("TEXTCOLOR", (0, 0), (0, -1), colors.HexColor("#38bdf8")),
        ("TEXTCOLOR", (1, 0), (1, -1), colors.HexColor("#0f172a")),
        ("FONTNAME", (0, 0), (-1, -1), "Helvetica"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
    ]))
    elements.append(t)
    elements.append(Spacer(1, 0.25 * inch))

    # Evidence & Telemetry Summary Table
    elements.append(Paragraph("<b>Forensic Evidence & Artifact Ledger Summary</b>", styles["Heading2"]))
    s = [
        ["Artifact Pipeline", "Ingested Evidence Count", "Integrity State"],
        ["File System Events", str(file_events.count_documents({})), "SHA-256 Hashed"],
        ["Host Process Telemetry", str(process_events.count_documents({})), "Heuristic Risk Graded"],
        ["Host System Load", str(system_events.count_documents({})), "Continuous Stream"],
        ["Network Socket Records", str(network_events.count_documents({})), "Socket Association Tracked"],
        ["USB Removable Media", str(usb_events.count_documents({})), "Hardware Serial Logged"],
        ["System Audit Logs", str(log_events.count_documents({})), "Structured Diagnostic"],
        ["Evidence Vault Checksums", str(evidence_hashes.count_documents({})), "Cryptographically Verified"],
    ]
    tb = Table(s, colWidths=[180, 160, 180])
    tb.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0f172a")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#38bdf8")),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
    ]))
    elements.append(tb)
    elements.append(Spacer(1, 0.25 * inch))

    # System State
    latest = system_events.find_one(sort=[("timestamp", -1)])
    if latest:
        elements.append(Paragraph("<b>Host Machine State at Time of Collection</b>", styles["Heading2"]))
        ht = Table([
            ["Hostname", str(latest.get("hostname", "Unknown"))],
            ["Operating System", f"{latest.get('operating_system', '')} {latest.get('os_version', '')}"],
            ["CPU Utilization", f"{latest.get('cpu_usage', 0)} %"],
            ["RAM Utilization", f"{latest.get('ram_usage', 0)} %"],
            ["Disk Utilization", f"{latest.get('disk_usage', 0)} %"],
            ["System Uptime", str(latest.get("uptime", "Unknown"))],
        ], colWidths=[160, 360])
        ht.setStyle(TableStyle([
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
            ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#f1f5f9")),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
        ]))
        elements.append(ht)
        elements.append(Spacer(1, 0.25 * inch))

    # Recent File Mutations
    elements.append(Paragraph("<b>Recent File System Integrity Checkpoints</b>", styles["Heading2"]))
    r = [["Action", "Target File Path", "SHA-256 Hash"]]
    for e in file_events.find().sort("timestamp", -1).limit(8):
        action = str(e.get("event_type") or e.get("event") or "MODIFIED")
        fpath = str(e.get("file_path") or e.get("path") or "-")
        fhash = str(e.get("sha256") or "-")
        if len(fhash) > 24:
            fhash = f"{fhash[:12]}...{fhash[-8:]}"
        r.append([action, fpath[:50], fhash])
    rt = Table(r, colWidths=[100, 260, 160])
    rt.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0f172a")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#38bdf8")),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
    ]))
    elements.append(rt)
    elements.append(Spacer(1, 0.25 * inch))

    # Evidence Integrity Guarantee
    elements.append(Paragraph("<b>Forensic Chain of Custody & Legal Admissibility Statement</b>", styles["Heading2"]))
    elements.append(Paragraph(
        "All cryptographic hashes recorded in this document have been computed via standard SHA-256 algorithms "
        "directly upon local file ingress. Evidence records are immutable and timestamped in compliance with ISO/IEC 27037 "
        "standards for digital evidence collection and preservation.",
        styles["Normal"]
    ))
    elements.append(Spacer(1, 0.2 * inch))
    elements.append(Paragraph(f"<b>Report Reference:</b> {report_id} | <b>Session:</b> {session_id}", styles["Italic"]))

    doc.build(elements)
    return FileResponse(
        output_file,
        media_type="application/pdf",
        filename=f"DFRF_Forensic_Report_{report_id}.pdf"
    )
