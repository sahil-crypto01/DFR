import uuid
import logging
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, HTTPException, Depends, Header, status
from pydantic import BaseModel, Field

from app.database.db import monitoring_sessions, agent_heartbeats
from app.core.security import get_current_user, log_audit_event

logger = logging.getLogger("uvicorn.error")

router = APIRouter(prefix="/sessions", tags=["Forensic Monitoring Sessions"])


class StartSessionRequest(BaseModel):
    case_reference: Optional[str] = Field("DFIR-CASE-LIVE", max_length=100)
    notes: Optional[str] = Field(None, max_length=500)


@router.post("/start")
def start_session(
    req: StartSessionRequest,
    current_user: dict = Depends(get_current_user)
):
    """
    Start a new forensic monitoring session for the authenticated investigator.
    Marks any previously active session for this user as completed.
    """
    user_id = current_user.get("id") or str(current_user.get("_id"))
    username = current_user.get("username", "investigator")
    now_utc = datetime.now(timezone.utc)

    # Complete any existing active session for this user
    try:
        monitoring_sessions.update_many(
            {"user_id": user_id, "status": "ACTIVE"},
            {"$set": {"status": "COMPLETED", "end_time": now_utc}}
        )
    except Exception as e:
        logger.warning(f"Error completing previous sessions: {e}")

    # Generate unique forensic session ID
    session_id = f"DFR-SESS-{uuid.uuid4().hex[:8].upper()}"

    # Determine latest agent hostname if available
    agent_host = "local-workstation"
    try:
        latest_hb = agent_heartbeats.find_one(sort=[("last_seen", -1)])
        if latest_hb and latest_hb.get("hostname"):
            agent_host = latest_hb["hostname"]
    except Exception:
        pass

    session_doc = {
        "session_id": session_id,
        "user_id": user_id,
        "username": username,
        "full_name": current_user.get("full_name") or username,
        "case_reference": req.case_reference or "DFIR-CASE-LIVE",
        "notes": req.notes or "Live forensic readiness collection",
        "hostname": agent_host,
        "status": "ACTIVE",
        "start_time": now_utc,
        "end_time": None,
        "event_counts": {
            "file": 0,
            "process": 0,
            "network": 0,
            "usb": 0,
            "log": 0
        }
    }

    try:
        monitoring_sessions.insert_one(session_doc)
    except Exception as e:
        logger.error(f"Failed to create monitoring session: {e}")
        raise HTTPException(status_code=500, detail="Database failure starting forensic session.")

    log_audit_event(
        action="FORENSIC_SESSION_STARTED",
        performed_by=username,
        target=session_id,
        details={"case_reference": req.case_reference}
    )

    return {
        "active": True,
        "session_id": session_id,
        "status": "ACTIVE",
        "case_reference": session_doc["case_reference"],
        "start_time": now_utc.isoformat(),
        "hostname": agent_host,
        "investigator": username
    }


@router.post("/stop")
def stop_session(
    current_user: dict = Depends(get_current_user)
):
    """
    Stop the investigator's active monitoring session.
    """
    user_id = current_user.get("id") or str(current_user.get("_id"))
    username = current_user.get("username", "investigator")
    now_utc = datetime.now(timezone.utc)

    active_session = monitoring_sessions.find_one({"user_id": user_id, "status": "ACTIVE"})
    if not active_session:
        return {"active": False, "message": "No active forensic monitoring session found."}

    start_time = active_session.get("start_time")
    duration_sec = 0
    if start_time:
        if start_time.tzinfo is None:
            start_time = start_time.replace(tzinfo=timezone.utc)
        duration_sec = int((now_utc - start_time).total_seconds())

    monitoring_sessions.update_one(
        {"_id": active_session["_id"]},
        {"$set": {
            "status": "COMPLETED",
            "end_time": now_utc,
            "duration_seconds": duration_sec
        }}
    )

    log_audit_event(
        action="FORENSIC_SESSION_STOPPED",
        performed_by=username,
        target=active_session.get("session_id"),
        details={"duration_seconds": duration_sec}
    )

    return {
        "active": False,
        "session_id": active_session.get("session_id"),
        "status": "COMPLETED",
        "start_time": start_time.isoformat() if start_time else "",
        "end_time": now_utc.isoformat(),
        "duration_seconds": duration_sec
    }


@router.get("/active")
def get_active_session(
    current_user: dict = Depends(get_current_user)
):
    """
    Get the currently active forensic monitoring session for this investigator.
    """
    user_id = current_user.get("id") or str(current_user.get("_id"))
    active_session = monitoring_sessions.find_one({"user_id": user_id, "status": "ACTIVE"})
    if not active_session:
        # Check if there is any globally active session
        global_active = monitoring_sessions.find_one({"status": "ACTIVE"}, sort=[("start_time", -1)])
        if global_active and (current_user.get("role", "").lower() in ["admin", "administrator"]):
            active_session = global_active

    if not active_session:
        return {"active": False, "session_id": None}

    st = active_session.get("start_time")
    if isinstance(st, datetime):
        st_iso = st.isoformat()
    else:
        st_iso = str(st or "")

    return {
        "active": True,
        "session_id": active_session.get("session_id"),
        "status": active_session.get("status"),
        "case_reference": active_session.get("case_reference"),
        "hostname": active_session.get("hostname"),
        "investigator": active_session.get("username"),
        "start_time": st_iso
    }


@router.get("")
def list_sessions(
    limit: int = 50,
    current_user: dict = Depends(get_current_user)
):
    """
    List historical forensic investigation sessions.
    """
    user_id = current_user.get("id") or str(current_user.get("_id"))
    is_admin = current_user.get("role", "").lower() in ["admin", "administrator"]

    query = {} if is_admin else {"user_id": user_id}

    try:
        cursor = monitoring_sessions.find(query).sort([("start_time", -1), ("_id", -1)]).limit(limit)
        results = []
        for doc in cursor:
            doc["_id"] = str(doc["_id"])
            if isinstance(doc.get("start_time"), datetime):
                doc["start_time"] = doc["start_time"].strftime("%Y-%m-%d %H:%M:%S")
            if isinstance(doc.get("end_time"), datetime):
                doc["end_time"] = doc["end_time"].strftime("%Y-%m-%d %H:%M:%S")
            results.append(doc)
        return results
    except Exception as e:
        logger.error(f"Error listing sessions: {e}")
        return []
