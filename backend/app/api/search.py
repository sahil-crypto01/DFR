from fastapi import APIRouter, Query
from app.database.db import (
    file_events,
    system_events,
    network_events,
    usb_events,
    log_events,
)

router = APIRouter()


from fastapi import APIRouter, Query
from datetime import datetime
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


def format_ts(ts):
    if isinstance(ts, datetime):
        return ts.strftime("%Y-%m-%d %H:%M:%S")
    return str(ts or "")[:19].replace("T", " ")


def extract_clean_message(event, event_type):
    if event_type == "File":
        ev = event.get("event_type") or event.get("action") or "MODIFIED"
        path = event.get("file_path") or event.get("path") or ""
        return f"{ev}: {path}"
    if event_type == "Process":
        name = event.get("name") or "Process"
        pid = event.get("pid", "")
        return f"Process {name} (PID: {pid})"
    if event_type == "Network":
        proc = event.get("process") or "System"
        rem = event.get("remote_ip") or ""
        port = event.get("remote_port") or ""
        return f"Connection {proc} -> {rem}:{port}" if rem else f"Network Socket: {proc}"
    if event_type == "USB":
        dev = event.get("device") or "USB Device"
        ev = event.get("event") or "CONNECTED"
        return f"USB {ev}: {dev}"
    if event_type == "System":
        cpu = event.get("cpu_usage", 0)
        ram = event.get("ram_usage", 0)
        return f"Host Status: CPU {cpu}%, RAM {ram}%"
    if event_type == "Evidence":
        fn = event.get("filename") or "Artifact"
        return f"Artifact Hash: {fn}"
    return str(event.get("log") or event.get("message") or "")


def determine_severity(event, event_type):
    risk = event.get("risk") or event.get("severity")
    if risk:
        return str(risk).capitalize()
    if event_type == "USB":
        return "High"
    if event_type == "File":
        ev = str(event.get("event_type") or "").upper()
        if ev in ("DELETED", "DELETE"):
            return "High"
        if ev in ("MOVED", "MOVE"):
            return "Medium"
        return "Low"
    if event_type == "Network":
        return "Medium"
    return "Low"


def search_collection(collection, event_type, keyword, limit=30):
    results = []
    kw = (keyword or "").strip().lower()

    try:
        cursor = collection.find().sort([("timestamp", -1), ("_id", -1)]).limit(100)
        for event in cursor:
            # Check fields
            raw_text = str(event).lower()
            if not kw or kw in raw_text:
                results.append({
                    "id": str(event.get("_id", "")),
                    "type": event_type,
                    "event": event.get("event_type") or event.get("event") or event_type,
                    "message": extract_clean_message(event, event_type),
                    "raw_message": raw_text,
                    "severity": determine_severity(event, event_type),
                    "timestamp": format_ts(event.get("timestamp") or event.get("created_at") or event.get("received_at")),
                    "file_path": event.get("file_path") or event.get("destination_path") or event.get("path") or "",
                    "sha256": event.get("sha256") or "",
                    "source": event.get("source") or event.get("hostname") or "agent",
                })
                if len(results) >= limit:
                    break
    except Exception:
        pass

    return results


@router.get("/search")
def search(keyword: str = Query(""), category: str | None = Query(None)):
    data = []
    cat = (category or "").strip().lower()

    if not cat or cat == "all" or cat == "file":
        data.extend(search_collection(file_events, "File", keyword))
    if not cat or cat == "all" or cat == "process":
        data.extend(search_collection(process_events, "Process", keyword))
    if not cat or cat == "all" or cat == "system":
        data.extend(search_collection(system_events, "System", keyword))
    if not cat or cat == "all" or cat == "network":
        data.extend(search_collection(network_events, "Network", keyword))
    if not cat or cat == "all" or cat == "usb":
        data.extend(search_collection(usb_events, "USB", keyword))
    if not cat or cat == "all" or cat == "log":
        data.extend(search_collection(log_events, "Log", keyword))
    if not cat or cat == "all" or cat == "evidence":
        data.extend(search_collection(evidence_hashes, "Evidence", keyword))

    # Sort descending by timestamp
    data.sort(key=lambda x: x.get("timestamp", ""), reverse=True)
    return data[:60]