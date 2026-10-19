
import os
import secrets
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel, Field

from app.database.db import file_events

router = APIRouter(prefix="/agent", tags=["Monitoring Agent"])


class FileEvent(BaseModel):
    event_type: str
    file_path: str
    timestamp: datetime
    sha256: str | None = None
    source_path: str | None = None
    destination_path: str | None = None


@router.post("/file-event")
def receive_file_event(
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

    record = event.model_dump()
    record["received_at"] = datetime.now(timezone.utc)
    record["source"] = "windows-monitor-agent"

    result = file_events.insert_one(record)

    return {
        "status": "accepted",
        "event_id": str(result.inserted_id)
    }
