from fastapi import APIRouter
from app.database.db import (
    file_events,
    usb_events,
    network_events,
    system_events,
)

router = APIRouter()


@router.get("/alerts")
def alerts():

    data = []

    # Latest USB Event
    usb = usb_events.find_one(sort=[("_id", -1)])
    if usb:
        data.append({
            "severity": "High",
            "title": "USB Device Activity",
            "message": "USB device detected.",
            "time": str(usb.get("timestamp", ""))
        })

    # Latest File Event
    file = file_events.find_one(sort=[("_id", -1)])
    if file:
        data.append({
            "severity": "Medium",
            "title": "File Activity",
            "message": "A monitored file changed.",
            "time": str(file.get("timestamp", ""))
        })

    # Latest Network Event
    network = network_events.find_one(sort=[("_id", -1)])
    if network:
        data.append({
            "severity": "Medium",
            "title": "Network Activity",
            "message": "Network traffic detected.",
            "time": str(network.get("timestamp", ""))
        })

    # Latest System Event
    system = system_events.find_one(sort=[("_id", -1)])
    if system:
        data.append({
            "severity": "Low",
            "title": "System Event",
            "message": "System event recorded.",
            "time": str(system.get("timestamp", ""))
        })

    return data