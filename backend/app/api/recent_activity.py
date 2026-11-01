import logging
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
)

logger = logging.getLogger("uvicorn.error")
router = APIRouter()


def format_timestamp(ts):
    if isinstance(ts, datetime):
        return ts.strftime("%Y-%m-%d %H:%M:%S")
    if isinstance(ts, str):
        return ts.replace("T", " ").replace("Z", "")[:19]
    return str(ts or "")


def parse_sort_key(event):
    ts = event.get("timestamp") or event.get("received_at")
    if isinstance(ts, datetime):
        return ts.isoformat()
    if isinstance(ts, str):
        return ts
    return ""


def extract_file_message(event):
    event_type = (
        event.get("event_type")
        or event.get("action")
        or event.get("event")
        or "MODIFIED"
    ).strip().upper()

    file_path = event.get("file_path") or event.get("path") or ""
    source_path = event.get("source_path")
    destination_path = event.get("destination_path")

    if event_type == "MOVED" or (source_path and destination_path):
        src = source_path or file_path or "Unknown"
        dst = destination_path or file_path or "Unknown"
        return f"Moved: {src} -> {dst}"
    elif event_type == "CREATED":
        return f"Created: {file_path}"
    elif event_type == "DELETED":
        return f"Deleted: {file_path}"
    elif event_type == "MODIFIED":
        return f"Modified: {file_path}"
    else:
        return f"{event_type.capitalize()}: {file_path}"


def extract_process_message(event):
    name = event.get("name") or "Process"
    pid = event.get("pid") or ""
    cpu = event.get("cpu_usage") or 0
    return f"Process {name} (PID: {pid}) | CPU: {cpu}%"


def extract_system_message(event):
    if "event" in event:
        return str(event["event"])
    if "message" in event:
        return str(event["message"])
    cpu = event.get("cpu_usage")
    ram = event.get("ram_usage")
    if cpu is not None and ram is not None:
        return f"System Status: CPU {cpu}%, RAM {ram}%"
    return "System Event Detected"


def extract_network_message(event):
    if "event" in event:
        return str(event["event"])
    proc = event.get("process") or "Unknown"
    remote = event.get("remote_ip")
    port = event.get("remote_port") or event.get("port")
    if remote and port:
        return f"Connection: {proc} -> {remote}:{port}"
    if remote:
        return f"Connection: {proc} -> {remote}"
    return f"Network Activity: {proc}"


def extract_usb_message(event):
    device = event.get("device") or "USB Device"
    status = event.get("event") or event.get("action") or "Connected"
    return f"USB {status}: {device}"


def extract_log_message(event):
    return str(event.get("log") or event.get("message") or "Log Record Logged")


def get_collection_events(collection, category, extract_fn, limit=10):
    data = []
    try:
        events = list(collection.find().sort([("timestamp", -1), ("_id", -1)]).limit(limit))
    except Exception as e:
        logger.warning(f"Error querying {category} events: {e}")
        return []

    for event in events:
        eid = str(event.get("_id", ""))
        action = (
            event.get("event_type")
            or event.get("action")
            or event.get("event")
            or category
        )
        if isinstance(action, str):
            action = action.upper()
        else:
            action = category.upper()

        raw_risk = str(event.get("risk") or event.get("severity") or "").capitalize()
        if raw_risk in ("Critical", "High", "Medium", "Low"):
            severity = raw_risk
        elif category == "File":
            severity = "High" if action in ("DELETED", "DELETE") else ("Medium" if action in ("MOVED", "MOVE") else "Low")
        elif category == "USB":
            severity = "High"
        elif category == "Network":
            severity = "Medium"
        elif category == "Log":
            severity = "Low"
        else:
            severity = "Low"

        data.append(
            {
                "id": eid,
                "type": category,
                "event": action,
                "message": extract_fn(event),
                "severity": severity,
                "source": event.get("source") or event.get("hostname") or "agent",
                "file_path": event.get("file_path") or event.get("destination_path") or event.get("path"),
                "sha256": event.get("sha256"),
                "timestamp": format_timestamp(event.get("timestamp") or event.get("received_at")),
                "_sort_key": parse_sort_key(event),
            }
        )

    return data


@router.get("/recent-activity")
def recent_activity():
    activity = []

    activity.extend(get_collection_events(file_events, "File", extract_file_message, limit=15))
    activity.extend(get_collection_events(process_events, "Process", extract_process_message, limit=10))
    activity.extend(get_collection_events(system_events, "System", extract_system_message, limit=8))
    activity.extend(get_collection_events(network_events, "Network", extract_network_message, limit=10))
    activity.extend(get_collection_events(usb_events, "USB", extract_usb_message, limit=8))
    activity.extend(get_collection_events(log_events, "Log", extract_log_message, limit=8))

    activity.sort(key=lambda x: x["_sort_key"], reverse=True)

    for item in activity:
        item.pop("_sort_key", None)

    return activity[:35]
