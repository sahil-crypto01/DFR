from datetime import datetime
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
)

router = APIRouter()


@router.get("/dashboard-stats")
def dashboard_stats():

    # Event Counts
    file_count = file_events.count_documents({})
    process_count = process_events.count_documents({})
    system_count = system_events.count_documents({})
    network_count = network_events.count_documents({})
    usb_count = usb_events.count_documents({})
    log_count = log_events.count_documents({})
    evidence_count = evidence_hashes.count_documents({})

    # Latest System Information
    latest_system = system_events.find_one(
        sort=[("timestamp", -1), ("_id", -1)]
    )

    cpu = latest_system.get("cpu_usage", 0) if latest_system else 0
    ram = latest_system.get("ram_usage", 0) if latest_system else 0
    disk = latest_system.get("disk_usage", 0) if latest_system else 0

    # Latest Event: check both file_events and usb_events
    latest_file = file_events.find_one(
        sort=[("timestamp", -1), ("_id", -1)]
    )
    latest_usb = usb_events.find_one(
        sort=[("timestamp", -1), ("_id", -1)]
    )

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
    else:
        latest_event = "No Recent Activity"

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
    }