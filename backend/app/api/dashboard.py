from datetime import datetime, timezone
from pathlib import Path
from fastapi import APIRouter

from app.database.db import (
    file_events,
    system_events,
    network_events,
    usb_events,
    log_events,
    process_events,
    evidence_hashes,
    agent_heartbeats,
    monitoring_sessions,
)

router = APIRouter()


@router.get("/dashboard-stats")
def dashboard_stats():
    # Event Counts (with safe fallbacks)
    try:
        file_count = file_events.count_documents({})
    except Exception:
        file_count = 0

    try:
        process_count = process_events.count_documents({})
    except Exception:
        process_count = 0

    try:
        system_count = system_events.count_documents({})
    except Exception:
        system_count = 0

    try:
        network_count = network_events.count_documents({})
    except Exception:
        network_count = 0

    try:
        usb_count = usb_events.count_documents({})
    except Exception:
        usb_count = 0

    try:
        log_count = log_events.count_documents({})
    except Exception:
        log_count = 0

    try:
        evidence_count = evidence_hashes.count_documents({})
    except Exception:
        evidence_count = 0

    # Agent Live Heartbeat Status
    agent_status = "Disconnected"
    agent_last_seen = None
    try:
        hb = agent_heartbeats.find_one(sort=[("last_seen", -1)])
        if hb and hb.get("last_seen"):
            ls = hb["last_seen"]
            if ls.tzinfo is None:
                ls = ls.replace(tzinfo=timezone.utc)
            now = datetime.now(timezone.utc)
            diff = (now - ls).total_seconds()
            agent_status = "Connected" if diff < 60 else "Offline"
            agent_last_seen = ls.isoformat()
    except Exception:
        pass

    # Latest System Information
    latest_system = None
    try:
        latest_system = system_events.find_one(
            sort=[("timestamp", -1), ("_id", -1)]
        )
    except Exception:
        pass

    cpu = latest_system.get("cpu_usage", 0) if latest_system else 0
    ram = latest_system.get("ram_usage", 0) if latest_system else 0
    disk = latest_system.get("disk_usage", 0) if latest_system else 0

    # Latest Event: check file_events and usb_events
    latest_file = None
    latest_usb = None
    try:
        latest_file = file_events.find_one(
            sort=[("timestamp", -1), ("_id", -1)]
        )
    except Exception:
        pass

    try:
        latest_usb = usb_events.find_one(
            sort=[("timestamp", -1), ("_id", -1)]
        )
    except Exception:
        pass

    candidates = []
    if latest_file:
        file_ts = latest_file.get("timestamp") or latest_file.get("received_at")
        f_type = (latest_file.get("event_type") or "MODIFIED").capitalize()
        f_path = latest_file.get("file_path") or latest_file.get("destination_path") or "Unknown"
        f_name = Path(f_path).name or f_path
        candidates.append((file_ts, f"File {f_type}: {f_name}"))

    if latest_usb:
        usb_ts = latest_usb.get("timestamp")
        usb_desc = latest_usb.get("event") or latest_usb.get("device") or "USB Event"
        candidates.append((usb_ts, f"USB: {usb_desc}"))

    def _ts_key(item):
        ts = item[0]
        if isinstance(ts, datetime):
            return ts.isoformat()
        return str(ts or "")

    if candidates:
        candidates.sort(key=_ts_key, reverse=True)
        latest_event = candidates[0][1]
        c_ts = candidates[0][0]
        last_event_time = c_ts.isoformat() if isinstance(c_ts, datetime) else str(c_ts or "")
    else:
        latest_event = "No Recent Activity"
        last_event_time = ""

    # Real threat severity counts
    crit_count = 0
    try:
        crit_count += system_events.count_documents({"risk": {"$in": ["Critical", "CRITICAL", "critical"]}})
    except Exception:
        pass

    high_count = usb_count
    try:
        high_count += network_events.count_documents({"risk": {"$in": ["High", "HIGH", "high"]}})
        high_count += process_events.count_documents({"risk": {"$in": ["High", "HIGH", "high"]}})
    except Exception:
        pass

    med_count = 0
    try:
        med_count += network_events.count_documents({"risk": {"$in": ["Medium", "MEDIUM", "medium"]}})
        med_count += process_events.count_documents({"risk": {"$in": ["Medium", "MEDIUM", "medium"]}})
    except Exception:
        pass

    low_count = 0
    try:
        low_count += network_events.count_documents({"risk": {"$in": ["Low", "LOW", "low"]}})
        low_count += process_events.count_documents({"risk": {"$in": ["Low", "LOW", "low"]}})
    except Exception:
        pass

    hostname = latest_system.get("hostname", "Unknown") if latest_system else "Unknown"
    operating_system = latest_system.get("operating_system") or latest_system.get("os", "Unknown") if latest_system else "Unknown"
    uptime = str(latest_system.get("uptime", "Unknown")) if latest_system else "Unknown"
    boot_time = str(latest_system.get("boot_time", "")) if latest_system else ""
    user = latest_system.get("username") or latest_system.get("user", "System") if latest_system else "System"

    # Active Monitoring Session
    active_session_data = {"active": False, "session_id": None}
    try:
        active_sess = monitoring_sessions.find_one({"status": "ACTIVE"}, sort=[("start_time", -1)])
        if active_sess:
            st = active_sess.get("start_time")
            st_str = st.isoformat() if isinstance(st, datetime) else str(st or "")
            active_session_data = {
                "active": True,
                "session_id": active_sess.get("session_id"),
                "case_reference": active_sess.get("case_reference", "LIVE-AUDIT"),
                "investigator": active_sess.get("username", "Investigator"),
                "start_time": st_str,
            }
    except Exception:
        pass

    return {
        "file_events": file_count,
        "process_events": process_count,
        "system_events": system_count,
        "network_events": network_count,
        "usb_events": usb_count,
        "log_events": log_count,
        "evidence": evidence_count,
        "alerts": usb_count + network_count,
        "cpu_usage": cpu,
        "ram_usage": ram,
        "disk_usage": disk,
        "latest_event": latest_event,
        "last_event_time": last_event_time,
        "hostname": hostname,
        "operating_system": operating_system,
        "uptime": uptime,
        "boot_time": boot_time,
        "user": user,
        "agent_status": agent_status,
        "agent_last_seen": agent_last_seen,
        "active_session": active_session_data,
        "severity_counts": {
            "critical": crit_count,
            "high": high_count,
            "medium": med_count,
            "low": low_count,
        },
    }
