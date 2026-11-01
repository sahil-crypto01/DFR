import time
import socket
import platform
import getpass
import uuid
import os
import psutil
from datetime import datetime, timezone

from app.database.db import system_events


def get_ip_address():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


def get_mac():
    try:
        mac = ":".join([
            "%02x" % ((uuid.getnode() >> ele) & 0xff)
            for ele in range(40, -8, -8)
        ])
        return mac.upper()
    except Exception:
        return "00:00:00:00:00:00"


def calculate_risk(cpu, ram, disk):
    score = 0
    if cpu >= 90:
        score += 2
    elif cpu >= 75:
        score += 1

    if ram >= 90:
        score += 2
    elif ram >= 75:
        score += 1

    if disk >= 95:
        score += 2
    elif disk >= 85:
        score += 1

    if score >= 5:
        return "Critical"
    if score >= 3:
        return "High"
    if score >= 1:
        return "Medium"
    return "Low"


def get_system_metrics():
    """Gather current host hardware and OS telemetry dictionary"""
    hostname = socket.gethostname()
    ip = get_ip_address()
    cpu = psutil.cpu_percent(interval=None)
    memory = psutil.virtual_memory()

    root_drive = "C:\\" if os.name == "nt" else "/"
    try:
        disk = psutil.disk_usage(root_drive)
    except Exception:
        disk = psutil.disk_usage(".")

    try:
        boot_time = datetime.fromtimestamp(psutil.boot_time(), tz=timezone.utc)
        uptime = str(datetime.now(timezone.utc) - boot_time).split(".")[0]
        boot_time_str = boot_time.strftime("%Y-%m-%d %H:%M:%S")
    except Exception:
        uptime = "Unknown"
        boot_time_str = ""

    user_name = getpass.getuser()
    os_sys = platform.system()
    cpu_freq = psutil.cpu_freq()

    return {
        "hostname": hostname,
        "username": user_name,
        "user": user_name,
        "operating_system": os_sys,
        "os": os_sys,
        "os_version": platform.version(),
        "kernel": platform.release(),
        "processor": platform.processor(),
        "cpu_usage": cpu,
        "cpu_cores": psutil.cpu_count() or 1,
        "cpu_frequency": round(cpu_freq.current, 2) if cpu_freq else 0.0,
        "ram_usage": memory.percent,
        "total_ram_gb": round(memory.total / (1024**3), 2),
        "used_ram_gb": round(memory.used / (1024**3), 2),
        "free_ram_gb": round(memory.available / (1024**3), 2),
        "disk_usage": disk.percent,
        "total_disk_gb": round(disk.total / (1024**3), 2),
        "used_disk_gb": round(disk.used / (1024**3), 2),
        "free_disk_gb": round(disk.free / (1024**3), 2),
        "boot_time": boot_time_str,
        "uptime": uptime,
        "ip_address": ip,
        "mac_address": get_mac(),
        "risk": calculate_risk(cpu, memory.percent, disk.percent),
        "timestamp": datetime.now(timezone.utc)
    }


def collect_system_information(verbose=True):
    try:
        data = get_system_metrics()
        # Insert event without purging historical records
        system_events.insert_one(data)

        if verbose:
            print(f"[SYSTEM] CPU: {data['cpu_usage']}% | RAM: {data['ram_usage']}% | Disk: {data['disk_usage']}%")
        return data
    except Exception as e:
        if verbose:
            print(f"[SYSTEM MONITOR ERROR] {e}")
        return None


if __name__ == "__main__":
    while True:
        collect_system_information()
        time.sleep(10)
