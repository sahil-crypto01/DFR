import time
import os
import psutil
from datetime import datetime, timezone

from app.database.db import usb_events

known_devices = set()


def calculate_risk(size_gb):
    if size_gb >= 128:
        return "High"
    if size_gb >= 32:
        return "Medium"
    return "Low"


def is_usb_device(partition):
    dev = str(partition.device or "").lower()
    opts = str(partition.opts or "").lower()
    fstype = str(partition.fstype or "").lower()
    mount = str(partition.mountpoint or "").upper()

    # Linux USB devices
    if dev.startswith("/dev/sd") or "/media/" in dev or "/mnt/" in dev:
        return True

    # Windows Removable Storage
    if "removable" in opts or "cdrom" in opts:
        return True

    # Windows non-system drives formatted with removable media filesystems
    if os.name == "nt" and not mount.startswith("C:"):
        if fstype in ["fat", "fat32", "exfat", "ntfs"]:
            # Check if drive letter is not fixed system drive
            return True

    return False


def scan_usb_changes():
    """
    Check for newly connected or removed removable/USB devices.
    Returns list of newly generated event dicts.
    """
    global known_devices
    generated_events = []
    current_devices = set()
    now = datetime.now(timezone.utc)

    try:
        partitions = psutil.disk_partitions(all=True)
    except Exception:
        return []

    for partition in partitions:
        if not is_usb_device(partition):
            continue

        dev_id = partition.device or partition.mountpoint
        current_devices.add(dev_id)

        if dev_id not in known_devices:
            try:
                usage = psutil.disk_usage(partition.mountpoint)
                total = round(usage.total / (1024**3), 2)
                used = round(usage.used / (1024**3), 2)
                free = round(usage.free / (1024**3), 2)
            except Exception:
                total, used, free = 0.0, 0.0, 0.0

            risk = calculate_risk(total)

            event_doc = {
                "event": "CONNECTED",
                "device": str(dev_id),
                "mount_point": str(partition.mountpoint),
                "filesystem": str(partition.fstype or "FAT32"),
                "total_gb": total,
                "used_gb": used,
                "free_gb": free,
                "risk": risk,
                "timestamp": now
            }
            generated_events.append(event_doc)

    # Detect removed devices
    removed_devices = known_devices - current_devices
    for dev in removed_devices:
        event_doc = {
            "event": "REMOVED",
            "device": str(dev),
            "mount_point": "",
            "filesystem": "",
            "total_gb": 0.0,
            "used_gb": 0.0,
            "free_gb": 0.0,
            "risk": "Low",
            "timestamp": now
        }
        generated_events.append(event_doc)

    known_devices = current_devices
    return generated_events


def monitor_usb(verbose=False):
    new_events = scan_usb_changes()
    for ev in new_events:
        try:
            usb_events.insert_one(ev)
            if verbose:
                print(f"[USB] {ev['event']}: {ev['device']} ({ev['mount_point']})")
        except Exception as e:
            if verbose:
                print(f"[USB MONITOR ERROR] {e}")
    return new_events


if __name__ == "__main__":
    while True:
        monitor_usb(verbose=True)
        time.sleep(3)
