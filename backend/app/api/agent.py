import logging
import os
import secrets
from datetime import datetime, timezone

from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel

from app.database.db import file_events
from app.api.websocket import broadcast

logger = logging.getLogger("uvicorn.error")

router = APIRouter(prefix="/agent", tags=["Monitoring Agent"])


class FileEvent(BaseModel):
    event_type: str
    file_path: str
    timestamp: datetime | None = None
    sha256: str | None = None
    source_path: str | None = None
    destination_path: str | None = None


@router.post("/file-event")
async def receive_file_event(
    event: FileEvent,
    x_agent_token: str = Header(default="")
):
    expected_token = os.getenv("MONITOR_AGENT_TOKEN", "")

    if not expected_token:
        raise HTTPException(
            status_code=503,
            detail="Monitoring agent is not configured"
        )

    if not secrets.compare_digest(x_agent_token, expected_token):
        raise HTTPException(
            status_code=401,
            detail="Invalid monitoring agent token"
        )

    # Normalize event_type to uppercase
    normalized_type = (event.event_type or "MODIFIED").strip().upper()

    # Ensure UTC timestamp
    event_time = event.timestamp
    if event_time is None:
        event_time = datetime.now(timezone.utc)
    elif event_time.tzinfo is None:
        event_time = event_time.replace(tzinfo=timezone.utc)

    record = {
        "event_type": normalized_type,
        "file_path": event.file_path,
        "timestamp": event_time,
        "sha256": event.sha256 if normalized_type != "DELETED" else None,
        "source_path": event.source_path,
        "destination_path": event.destination_path,
        "received_at": datetime.now(timezone.utc),
        "source": "windows-monitor-agent",
    }

    try:
        result = file_events.insert_one(record)
        event_id = str(result.inserted_id)
    except Exception as e:
        logger.error(f"Failed to insert file event into MongoDB: {e}")
        raise HTTPException(status_code=500, detail="Database write failure")

    # Broadcast to live WebSocket clients
    try:
        ws_payload = {
            "type": "file_event",
            "data": {
                "id": event_id,
                "event_type": normalized_type,
                "file_path": event.file_path,
                "timestamp": event_time.isoformat(),
                "sha256": record["sha256"],
                "source_path": event.source_path,
                "destination_path": event.destination_path,
                "source": record["source"],
            }
        }
        await broadcast(ws_payload)
    except Exception as ws_err:
        logger.warning(f"Failed to broadcast file event over websocket: {ws_err}")

    return {
        "status": "accepted",
        "event_id": event_id
    }
