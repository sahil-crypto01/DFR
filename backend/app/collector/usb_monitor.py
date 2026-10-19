import time
import psutil
from datetime import datetime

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
    if dev.startswith("/dev/sd") or "/media/" in dev:
        return True

    # Windows Removable Storage
    if "removable" in opts or "cdrom" in opts:
        return True

    # Removable flash drives often formatted as FAT32 / exFAT on Windows non-C drive
    if fstype in ["fat32", "exfat"] and not mount.startswith("C:"):
        return True

    return False


def monitor_usb():

    global known_devices

    current_devices = set()

    for partition in psutil.disk_partitions(all=True):

        if not is_usb_device(partition):
            continue


        current_devices.add(partition.device)

        if partition.device not in known_devices:

            try:

                usage = psutil.disk_usage(partition.mountpoint)

                total = round(usage.total / (1024**3), 2)
                used = round(usage.used / (1024**3), 2)
                free = round(usage.free / (1024**3), 2)

                risk = calculate_risk(total)

                document = {

                    "event": "CONNECTED",

                    "device": partition.device,

                    "mount_point": partition.mountpoint,

                    "filesystem": partition.fstype,

                    "total_gb": total,

                    "used_gb": used,

                    "free_gb": free,

                    "risk": risk,

                    "timestamp": datetime.now()

                }

                usb_events.insert_one(document)

                print("\n==============================")
                print("USB DEVICE CONNECTED")
                print("==============================")
                print(f"Device       : {partition.device}")
                print(f"Mount Point  : {partition.mountpoint}")
                print(f"File System  : {partition.fstype}")
                print(f"Total Space  : {total} GB")
                print(f"Used Space   : {used} GB")
                print(f"Free Space   : {free} GB")
                print(f"Risk Level   : {risk}")
                print(f"Time         : {datetime.now()}")
                print("==============================")

            except Exception:
                pass

    for device in known_devices - current_devices:

        document = {

            "event": "REMOVED",

            "device": device,

            "timestamp": datetime.now()

        }

        usb_events.insert_one(document)

        print("\n==============================")
        print("USB DEVICE REMOVED")
        print("==============================")
        print(f"Device : {device}")
        print(f"Time   : {datetime.now()}")
        print("==============================")

    known_devices = current_devices


if __name__ == "__main__":

    while True:

        monitor_usb()

        time.sleep(2)