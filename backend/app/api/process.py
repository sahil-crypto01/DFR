import logging
from datetime import datetime
from fastapi import APIRouter
from app.database.db import process_events

logger = logging.getLogger("uvicorn.error")

router = APIRouter(tags=["Process Monitoring"])


@router.get("/process-events")
def get_process_events(limit: int = 100):
    """
    Retrieve recent process events sorted by timestamp descending.
    """
    try:
        cursor = process_events.find().sort([("timestamp", -1), ("_id", -1)]).limit(limit)
        results = []
        for doc in cursor:
            doc["_id"] = str(doc["_id"])
            if isinstance(doc.get("timestamp"), datetime):
                doc["timestamp"] = doc["timestamp"].strftime("%Y-%m-%d %H:%M:%S")
            if isinstance(doc.get("start_time"), datetime):
                doc["start_time"] = doc["start_time"].strftime("%Y-%m-%d %H:%M:%S")
            results.append(doc)
        return results
    except Exception as e:
        logger.error(f"Error reading process events: {e}")
        return []
