from fastapi import APIRouter
from datetime import datetime
from app.database.db import (
    file_events,
    usb_events,
    network_events,
    system_events,
    process_events,
)

router = APIRouter()


def fmt_time(ts):
    if isinstance(ts, datetime):
        return ts.strftime("%Y-%m-%d %H:%M:%S")
    return str(ts or "")[:19].replace("T", " ")


@router.get("/alerts")
def alerts():
    data = []

    # 1. USB Events (High Severity hardware attachment/removal)
    try:
        for usb in usb_events.find().sort([("timestamp", -1), ("_id", -1)]).limit(5):
            dev = usb.get("device") or usb.get("mount_point") or "USB Storage"
            ev = usb.get("event") or "CONNECTED"
            data.append({
                "id": str(usb.get("_id", "")),
                "severity": "High",
                "category": "USB",
                "title": f"USB {ev}: {dev}",
                "message": f"Removable device event: {dev} ({ev})",
                "time": fmt_time(usb.get("timestamp")),
                "timestamp": fmt_time(usb.get("timestamp")),
                "event": f"USB {ev}: {dev}",
            })
    except Exception:
        pass

    # 2. Critical/High Risk Network Activity
    try:
        for net in network_events.find({"risk": {"$in": ["High", "HIGH", "Medium"]}}).sort([("timestamp", -1), ("_id", -1)]).limit(5):
            proc = net.get("process") or "Unknown"
            r_ip = net.get("remote_ip") or "Remote"
            r_port = net.get("remote_port") or ""
            risk = str(net.get("risk") or "Medium").capitalize()
            data.append({
                "id": str(net.get("_id", "")),
                "severity": risk,
                "category": "Network",
                "title": f"Suspicious Connection: {proc}",
                "message": f"Process {proc} connected to {r_ip}:{r_port}",
                "time": fmt_time(net.get("timestamp")),
                "timestamp": fmt_time(net.get("timestamp")),
                "event": f"Network {risk}: {proc} -> {r_ip}",
            })
    except Exception:
        pass

    # 3. High Risk Process Activity
    try:
        for proc in process_events.find({"risk": {"$in": ["High", "HIGH"]}}).sort([("timestamp", -1), ("_id", -1)]).limit(3):
            p_name = proc.get("name") or "Process"
            cpu = proc.get("cpu_usage") or 0
            data.append({
                "id": str(proc.get("_id", "")),
                "severity": "High",
                "category": "Process",
                "title": f"High Risk Process: {p_name}",
                "message": f"Process {p_name} (PID {proc.get('pid')}) exhibiting elevated CPU ({cpu}%) or unusual path",
                "time": fmt_time(proc.get("timestamp") or proc.get("start_time")),
                "timestamp": fmt_time(proc.get("timestamp") or proc.get("start_time")),
                "event": f"Process Alert: {p_name}",
            })
    except Exception:
        pass

    # 4. Monitored File Deletions / Modifications
    try:
        for f in file_events.find({"event_type": {"$in": ["DELETED", "MOVED"]}}).sort([("timestamp", -1), ("_id", -1)]).limit(3):
            ev_type = f.get("event_type") or "DELETED"
            f_path = f.get("file_path") or f.get("destination_path") or ""
            sev = "High" if ev_type == "DELETED" else "Medium"
            data.append({
                "id": str(f.get("_id", "")),
                "severity": sev,
                "category": "File",
                "title": f"File {ev_type}: {f_path}",
                "message": f"Monitored forensic file was {ev_type.lower()}: {f_path}",
                "time": fmt_time(f.get("timestamp")),
                "timestamp": fmt_time(f.get("timestamp")),
                "event": f"File {ev_type}: {f_path}",
            })
    except Exception:
        pass

    # Sort descending by time
    data.sort(key=lambda x: x.get("time", ""), reverse=True)

    # Fallback if no alerts in database
    if not data:
        data.append({
            "severity": "Low",
            "category": "System",
            "title": "System Telemetry Normal",
            "message": "No active security incidents detected across monitored endpoints.",
            "time": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "event": "System Nominal",
        })

    return data[:10]