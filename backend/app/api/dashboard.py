from fastapi import APIRouter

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


@router.get("/dashboard-stats")
def dashboard_stats():

    # Event Counts
    file_count = file_events.count_documents({})
    process_count = process_events.count_documents({})
    system_count = system_events.count_documents({})
    network_count = network_events.count_documents({})
    usb_count = usb_events.count_documents({})
    log_count = log_events.count_documents({})
    evidence_count = evidence_hashes.count_documents({})

    # Latest System Information
    latest_system = system_events.find_one(
        sort=[("timestamp", -1)]
    )

    cpu = latest_system["cpu_usage"] if latest_system else 0
    ram = latest_system["ram_usage"] if latest_system else 0
    disk = latest_system["disk_usage"] if latest_system else 0

    # Latest USB Event
    latest_usb = usb_events.find_one(
        sort=[("timestamp", -1)]
    )

    latest_event = (
        latest_usb["event"]
        if latest_usb
        else "No Recent Activity"
    )

    return {

        "file_events": file_count,
        "process_events": process_count,
        "system_events": system_count,
        "network_events": network_count,
        "usb_events": usb_count,
        "log_events": log_count,

        "evidence": evidence_count,

        "alerts": usb_count + network_count,

        "cpu_usage": cpu,
        "ram_usage": ram,
        "disk_usage": disk,

        "latest_event": latest_event

    }