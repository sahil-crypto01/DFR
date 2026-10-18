from fastapi import APIRouter
from app.database.db import (
    file_events,
    system_events,
    network_events,
    usb_events,
    log_events,
)

router = APIRouter()


def extract_message(event):
    """
    Extract a readable message from different collections.
    """

    if "log" in event:
        return event["log"]

    elif "event" in event:
        return event["event"]

    elif "message" in event:
        return event["message"]

    elif "file_path" in event:
        action = event.get("action", "Modified")
        return f"{action}: {event['file_path']}"

    elif "device" in event:
        return f"USB Device: {event['device']}"

    else:
        return "Activity Detected"


def get_events(collection, event_type):
    data = []

    events = list(collection.find().sort("_id", -1).limit(5))

    for event in events:

        data.append(
            {
                "type": event_type,
                "message": extract_message(event),
                "timestamp": str(event.get("timestamp", "")),
            }
        )

    return data


@router.get("/recent-activity")
def recent_activity():

    activity = []

    activity.extend(get_events(file_events, "File"))
    activity.extend(get_events(system_events, "System"))
    activity.extend(get_events(network_events, "Network"))
    activity.extend(get_events(usb_events, "USB"))
    activity.extend(get_events(log_events, "Log"))

    activity.sort(
        key=lambda x: x["timestamp"],
        reverse=True,
    )

    return activity[:10]