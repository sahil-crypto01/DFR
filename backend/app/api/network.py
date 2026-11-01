import logging
from datetime import datetime
from fastapi import APIRouter
from app.database.db import network_events

logger = logging.getLogger("uvicorn.error")

router = APIRouter(tags=["Network Monitoring"])


@router.get("/network-events")
def get_network_events(limit: int = 100):
    """
    Retrieve active and recorded network socket connections.
    """
    try:
        cursor = network_events.find().sort([("timestamp", -1), ("_id", -1)]).limit(limit)
        results = []
        for doc in cursor:
            doc["_id"] = str(doc["_id"])
            if isinstance(doc.get("timestamp"), datetime):
                doc["timestamp"] = doc["timestamp"].strftime("%Y-%m-%d %H:%M:%S")
            results.append(doc)
        return results
    except Exception as e:
        logger.error(f"Error reading network events: {e}")
        return []
