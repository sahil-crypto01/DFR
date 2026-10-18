from fastapi import APIRouter, Query
from app.database.db import (
    file_events,
    system_events,
    network_events,
    usb_events,
    log_events,
)

router = APIRouter()


def search_collection(collection, event_type, keyword):
    results = []

    for event in collection.find():
        text = str(event).lower()

        if keyword.lower() in text:
            results.append({
                "type": event_type,
                "message": text,
                "timestamp": str(event.get("timestamp", ""))
            })

    return results


@router.get("/search")
def search(keyword: str = Query(...)):

    data = []

    data.extend(search_collection(file_events, "File", keyword))
    data.extend(search_collection(system_events, "System", keyword))
    data.extend(search_collection(network_events, "Network", keyword))
    data.extend(search_collection(usb_events, "USB", keyword))
    data.extend(search_collection(log_events, "Log", keyword))

    return data