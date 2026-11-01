import os
import secrets
import logging
import uuid
from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Header, HTTPException, status
from pydantic import BaseModel, Field

from app.database.db import (
    file_events,
    process_events,
    system_events,
    network_events,
    usb_events,
    log_events,
    agent_heartbeats,
    monitoring_sessions,
)
from app.api.websocket import broadcast

logger = logging.getLogger("uvicorn.error")

router = APIRouter(prefix="/agent", tags=["Monitoring Agent"])


def get_active_session_id(provided_id: Optional[str] = None) -> str:
    if provided_id and provided_id != "BASELINE":
        return provided_id
    try:
        active = monitoring_sessions.find_one({"status": "ACTIVE"}, sort=[("start_time", -1)])
        if active:
            return active.get("session_id", "BASELINE")
    except Exception:
        pass
    return "BASELINE"


@router.get("/active-session")
def get_current_active_session():
    """Retrieve currently active monitoring session ID for telemetry tagging"""
    try:
        active = monitoring_sessions.find_one({"status": "ACTIVE"}, sort=[("start_time", -1)])
        if active:
            return {
                "active": True,
                "session_id": active.get("session_id"),
                "case_reference": active.get("case_reference"),
                "investigator": active.get("username"),
                "start_time": active.get("start_time")
            }
    except Exception:
        pass
    return {"active": False, "session_id": "BASELINE"}


def verify_agent_token(x_agent_token: str = Header(default="")):
    expected = os.getenv("MONITOR_AGENT_TOKEN", "").strip()
    if not expected:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Monitoring agent token is not configured on server."
        )
    if not secrets.compare_digest(x_agent_token, expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or unauthorized monitoring agent token."
        )
    return True


def parse_timestamp(ts: Optional[datetime]) -> datetime:
    if ts is None:
        return datetime.now(timezone.utc)
    if ts.tzinfo is None:
        return ts.replace(tzinfo=timezone.utc)
    return ts


# -------------------------------------------------------------
# Data Models
# -------------------------------------------------------------

class FileEventIn(BaseModel):
    event_type: str
    file_path: str
    file_name: Optional[str] = None
    file_extension: Optional[str] = None
    file_size: Optional[int] = None
    timestamp: Optional[datetime] = None
    sha256: Optional[str] = None
    source_path: Optional[str] = None
    destination_path: Optional[str] = None
    hostname: Optional[str] = None


class ProcessEventItem(BaseModel):
    pid: Optional[int] = None
    name: str
    username: Optional[str] = None
    path: Optional[str] = None
    status: Optional[str] = "RUNNING"
    cpu_usage: Optional[float] = 0.0
    memory_mb: Optional[float] = 0.0
    risk: Optional[str] = "Low"
    start_time: Optional[datetime] = None
    timestamp: Optional[datetime] = None
    hostname: Optional[str] = None


class ProcessBatchIn(BaseModel):
    processes: List[ProcessEventItem]
    hostname: Optional[str] = None


class SystemEventIn(BaseModel):
    hostname: str
    username: Optional[str] = None
    operating_system: Optional[str] = "Windows"
    os_version: Optional[str] = None
    kernel: Optional[str] = None
    processor: Optional[str] = None
    cpu_usage: float
    cpu_cores: Optional[int] = None
    cpu_frequency: Optional[float] = None
    ram_usage: float
    total_ram_gb: Optional[float] = None
    used_ram_gb: Optional[float] = None
    free_ram_gb: Optional[float] = None
    disk_usage: float
    total_disk_gb: Optional[float] = None
    used_disk_gb: Optional[float] = None
    free_disk_gb: Optional[float] = None
    uptime: Optional[str] = None
    ip_address: Optional[str] = None
    mac_address: Optional[str] = None
    risk: Optional[str] = "Low"
    timestamp: Optional[datetime] = None


class NetworkEventItem(BaseModel):
    pid: Optional[int] = None
    process: Optional[str] = "System"
    local_ip: Optional[str] = ""
    local_port: Optional[int] = None
    remote_ip: Optional[str] = ""
    remote_port: Optional[int] = None
    status: Optional[str] = "ESTABLISHED"
    protocol: Optional[str] = "TCP"
    risk: Optional[str] = "Low"
    timestamp: Optional[datetime] = None
    hostname: Optional[str] = None


class NetworkBatchIn(BaseModel):
    connections: List[NetworkEventItem]
    hostname: Optional[str] = None


class USBEventIn(BaseModel):
    event: str  # CONNECTED or REMOVED
    device: str
    mount_point: Optional[str] = ""
    filesystem: Optional[str] = ""
    total_gb: Optional[float] = None
    used_gb: Optional[float] = None
    free_gb: Optional[float] = None
    risk: Optional[str] = "Low"
    timestamp: Optional[datetime] = None
    hostname: Optional[str] = None


class LogEventItem(BaseModel):
    log: str
    message: Optional[str] = None
    source: Optional[str] = "System"
    level: Optional[str] = "INFO"
    event_id: Optional[str] = None
    hostname: Optional[str] = None
    timestamp: Optional[datetime] = None


class LogBatchIn(BaseModel):
    logs: List[LogEventItem]
    hostname: Optional[str] = None


class HeartbeatIn(BaseModel):
    agent_id: str
    hostname: str
    ip_address: Optional[str] = None
    version: Optional[str] = "2.0.0"
    monitored_folder: Optional[str] = None
    active_monitors: Optional[List[str]] = Field(default_factory=list)
    timestamp: Optional[datetime] = None


# -------------------------------------------------------------
# Endpoints
# -------------------------------------------------------------

@router.post("/heartbeat")
def receive_heartbeat(
    payload: HeartbeatIn,
    x_agent_token: str = Header(default="")
):
    """Receive periodic telemetry heartbeat from monitoring agent"""
    verify_agent_token(x_agent_token)

    ts = parse_timestamp(payload.timestamp)
    doc = {
        "agent_id": payload.agent_id,
        "hostname": payload.hostname,
        "ip_address": payload.ip_address,
        "version": payload.version,
        "monitored_folder": payload.monitored_folder,
        "active_monitors": payload.active_monitors,
        "last_seen": ts,
        "status": "ONLINE"
    }

    try:
        agent_heartbeats.update_one(
            {"agent_id": payload.agent_id},
            {"$set": doc},
            upsert=True
        )
    except Exception as e:
        logger.error(f"Heartbeat update failure: {e}")
        raise HTTPException(status_code=500, detail="Database write failure")

    return {"status": "healthy", "received_at": ts.isoformat()}


@router.get("/status")
def get_agent_status():
    """Retrieve the latest health and connection state of monitoring agents"""
    try:
        latest = agent_heartbeats.find_one(sort=[("last_seen", -1)])
        if not latest:
            return {
                "status": "DISCONNECTED",
                "message": "No monitoring agent heartbeat registered yet.",
                "last_seen": None
            }

        latest["_id"] = str(latest["_id"])
        last_seen = latest.get("last_seen")
        now = datetime.now(timezone.utc)

        # If seen within last 60s, it's ONLINE
        if last_seen:
            if last_seen.tzinfo is None:
                last_seen = last_seen.replace(tzinfo=timezone.utc)
            diff = (now - last_seen).total_seconds()
            is_online = diff < 60
            latest["status"] = "ONLINE" if is_online else "OFFLINE"
            latest["seconds_since_heartbeat"] = int(diff)
            latest["last_seen"] = last_seen.isoformat()

        return latest
    except Exception as e:
        return {"status": "ERROR", "detail": str(e)}


@router.post("/file-event")
async def receive_file_event(
    event: FileEventIn,
    x_agent_token: str = Header(default="")
):
    """Receive file system mutation event from watchdog agent"""
    verify_agent_token(x_agent_token)

    normalized_type = (event.event_type or "MODIFIED").strip().upper()
    event_time = parse_timestamp(event.timestamp)

    # Derive name and extension if not provided
    p_str = event.file_path or event.destination_path or ""
    f_name = event.file_name or os.path.basename(p_str)
    f_ext = event.file_extension or os.path.splitext(f_name)[1].lower()

    # Rule-based severity
    if normalized_type in ["DELETED", "DELETE"]:
        severity = "High"
    elif normalized_type in ["MOVED", "MOVE"]:
        severity = "Medium"
    elif f_ext in [".exe", ".bat", ".ps1", ".vbs", ".dll", ".sh"]:
        severity = "Medium"
    else:
        severity = "Low"

    record = {
        "event_id": str(uuid.uuid4()),
        "event_type": normalized_type,
        "event": normalized_type,
        "category": "File",
        "file_path": event.file_path,
        "path": event.file_path,
        "file_name": f_name,
        "file_extension": f_ext,
        "file_size": event.file_size,
        "timestamp": event_time,
        "sha256": event.sha256 if normalized_type != "DELETED" else None,
        "source_path": event.source_path,
        "destination_path": event.destination_path,
        "hostname": event.hostname or "agent-host",
        "source": "windows-watchdog",
        "severity": severity,
        "received_at": datetime.now(timezone.utc),
    }

    try:
        res = file_events.insert_one(record)
        event_id = str(res.inserted_id)
    except Exception as e:
        logger.error(f"Failed to insert file event: {e}")
        raise HTTPException(status_code=500, detail="Database write failure")

    # Broadcast over WebSocket
    try:
        await broadcast({
            "type": "file_event",
            "data": {
                "id": event_id,
                "event_type": normalized_type,
                "file_path": record["file_path"],
                "timestamp": event_time.isoformat(),
                "sha256": record["sha256"],
                "severity": severity
            }
        })
    except Exception:
        pass

    return {"status": "accepted", "event_id": event_id}


@router.post("/process-events")
def receive_process_events(
    payload: ProcessBatchIn,
    x_agent_token: str = Header(default="")
):
    """Receive process table telemetry from monitoring agent"""
    verify_agent_token(x_agent_token)

    now = datetime.now(timezone.utc)
    docs = []

    for p in payload.processes:
        start_t = parse_timestamp(p.start_time)
        ts = parse_timestamp(p.timestamp)

        docs.append({
            "event_id": str(uuid.uuid4()),
            "category": "Process",
            "pid": p.pid,
            "name": p.name,
            "username": p.username or "SYSTEM",
            "path": p.path or "",
            "status": p.status or "RUNNING",
            "cpu_usage": p.cpu_usage or 0.0,
            "memory_mb": p.memory_mb or 0.0,
            "risk": p.risk or "Low",
            "severity": p.risk or "Low",
            "start_time": start_t,
            "timestamp": ts,
            "hostname": p.hostname or payload.hostname or "agent-host",
            "received_at": now
        })

    if docs:
        try:
            # We keep the latest process state up-to-date while archiving events
            process_events.insert_many(docs)
        except Exception as e:
            logger.error(f"Process events insert error: {e}")
            raise HTTPException(status_code=500, detail="Database write failure")

    return {"status": "accepted", "count": len(docs)}


@router.post("/system-event")
def receive_system_event(
    event: SystemEventIn,
    x_agent_token: str = Header(default="")
):
    """Receive real-time operating system performance telemetry from agent"""
    verify_agent_token(x_agent_token)

    ts = parse_timestamp(event.timestamp)
    now = datetime.now(timezone.utc)

    doc = {
        "event_id": str(uuid.uuid4()),
        "category": "System",
        "hostname": event.hostname,
        "username": event.username or "SYSTEM",
        "user": event.username or "SYSTEM",
        "operating_system": event.operating_system or "Windows",
        "os": event.operating_system or "Windows",
        "os_version": event.os_version or "",
        "kernel": event.kernel or "",
        "processor": event.processor or "",
        "cpu_usage": event.cpu_usage,
        "cpu_cores": event.cpu_cores,
        "cpu_frequency": event.cpu_frequency,
        "ram_usage": event.ram_usage,
        "total_ram_gb": event.total_ram_gb,
        "used_ram_gb": event.used_ram_gb,
        "free_ram_gb": event.free_ram_gb,
        "disk_usage": event.disk_usage,
        "total_disk_gb": event.total_disk_gb,
        "used_disk_gb": event.used_disk_gb,
        "free_disk_gb": event.free_disk_gb,
        "uptime": event.uptime or "",
        "ip_address": event.ip_address or "",
        "mac_address": event.mac_address or "",
        "risk": event.risk or "Low",
        "severity": event.risk or "Low",
        "timestamp": ts,
        "received_at": now
    }

    try:
        system_events.insert_one(doc)
    except Exception as e:
        logger.error(f"System event insert error: {e}")
        raise HTTPException(status_code=500, detail="Database write failure")

    return {"status": "accepted", "timestamp": ts.isoformat()}


@router.post("/network-events")
def receive_network_events(
    payload: NetworkBatchIn,
    x_agent_token: str = Header(default="")
):
    """Receive network socket connections from agent"""
    verify_agent_token(x_agent_token)

    now = datetime.now(timezone.utc)
    docs = []

    for conn in payload.connections:
        ts = parse_timestamp(conn.timestamp)

        docs.append({
            "event_id": str(uuid.uuid4()),
            "category": "Network",
            "pid": conn.pid,
            "process": conn.process or "System",
            "local_ip": conn.local_ip or "",
            "local_port": conn.local_port,
            "remote_ip": conn.remote_ip or "",
            "remote_port": conn.remote_port,
            "status": conn.status or "ESTABLISHED",
            "protocol": conn.protocol or "TCP",
            "risk": conn.risk or "Low",
            "severity": conn.risk or "Low",
            "timestamp": ts,
            "hostname": conn.hostname or payload.hostname or "agent-host",
            "received_at": now
        })

    if docs:
        try:
            network_events.insert_many(docs)
        except Exception as e:
            logger.error(f"Network events insert error: {e}")
            raise HTTPException(status_code=500, detail="Database write failure")

    return {"status": "accepted", "count": len(docs)}


@router.post("/usb-event")
def receive_usb_event(
    event: USBEventIn,
    x_agent_token: str = Header(default="")
):
    """Receive removable media connection or detachment event from agent"""
    verify_agent_token(x_agent_token)

    ts = parse_timestamp(event.timestamp)
    ev_type = (event.event or "CONNECTED").strip().upper()

    doc = {
        "event_id": str(uuid.uuid4()),
        "category": "USB",
        "event": ev_type,
        "device": event.device,
        "mount_point": event.mount_point or "",
        "mountpoint": event.mount_point or "",
        "filesystem": event.filesystem or "FAT32",
        "file_system": event.filesystem or "FAT32",
        "total_gb": event.total_gb or 0.0,
        "used_gb": event.used_gb or 0.0,
        "free_gb": event.free_gb or 0.0,
        "risk": event.risk or "Medium",
        "severity": "High" if ev_type == "CONNECTED" else "Medium",
        "hostname": event.hostname or "agent-host",
        "timestamp": ts,
        "received_at": datetime.now(timezone.utc)
    }

    try:
        usb_events.insert_one(doc)
    except Exception as e:
        logger.error(f"USB event insert error: {e}")
        raise HTTPException(status_code=500, detail="Database write failure")

    return {"status": "accepted", "event": ev_type}


@router.post("/log-events")
def receive_log_events(
    payload: LogBatchIn,
    x_agent_token: str = Header(default="")
):
    """Receive structured diagnostic or security log records from agent"""
    verify_agent_token(x_agent_token)

    now = datetime.now(timezone.utc)
    docs = []

    for l in payload.logs:
        ts = parse_timestamp(l.timestamp)
        lvl = (l.level or "INFO").strip().upper()

        if lvl in ["CRITICAL", "FATAL"]:
            sev = "Critical"
        elif lvl in ["ERROR", "ERR"]:
            sev = "High"
        elif lvl in ["WARN", "WARNING"]:
            sev = "Medium"
        else:
            sev = "Low"

        docs.append({
            "event_id": l.event_id or str(uuid.uuid4()),
            "category": "Log",
            "log": l.log or l.message or "",
            "message": l.message or l.log or "",
            "source": l.source or "System",
            "level": lvl,
            "severity": sev,
            "timestamp": ts,
            "hostname": l.hostname or payload.hostname or "agent-host",
            "received_at": now
        })

    if docs:
        try:
            log_events.insert_many(docs)
        except Exception as e:
            logger.error(f"Log events insert error: {e}")
            raise HTTPException(status_code=500, detail="Database write failure")

    return {"status": "accepted", "count": len(docs)}
