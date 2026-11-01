import time
import os
import psutil
from datetime import datetime, timezone

from app.database.db import process_events


def calculate_risk(cpu, memory_mb, path):
    if cpu >= 80:
        return "High"
    if memory_mb >= 1000:
        return "Medium"
    if path:
        lower_path = path.lower()
        if any(bad in lower_path for bad in ["/tmp/", "\\temp\\", "appdata\\local\\temp"]):
            return "High"
        if "powershell" in lower_path or "cmd.exe" in lower_path:
            return "Medium"
    return "Low"


def get_process_list(limit=50):
    """Snapshot current running processes using psutil"""
    docs = []
    now = datetime.now(timezone.utc)

    for proc in psutil.process_iter([
        "pid",
        "name",
        "username",
        "exe",
        "status",
        "create_time"
    ]):
        try:
            info = proc.info
            p_pid = info["pid"]
            p_name = info["name"] or "Unknown"

            # Skip idle or system kernel idle processes
            if p_pid == 0 and p_name.lower() in ["system idle process", "kernel_task"]:
                continue

            cpu = proc.cpu_percent(interval=None)
            mem_info = proc.memory_info()
            mem_mb = round(mem_info.rss / (1024 * 1024), 2)
            exe_path = info.get("exe") or ""

            try:
                c_time = datetime.fromtimestamp(info["create_time"], tz=timezone.utc) if info.get("create_time") else now
            except Exception:
                c_time = now

            risk = calculate_risk(cpu, mem_mb, exe_path)

            docs.append({
                "pid": p_pid,
                "name": p_name,
                "username": info.get("username") or "SYSTEM",
                "path": exe_path,
                "status": info.get("status") or "RUNNING",
                "cpu_usage": cpu,
                "memory_mb": mem_mb,
                "risk": risk,
                "start_time": c_time,
                "timestamp": now
            })
        except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess):
            continue

    # Sort by cpu and memory usage to return most significant processes
    docs.sort(key=lambda x: (x["cpu_usage"], x["memory_mb"]), reverse=True)
    return docs[:limit]


def collect_processes(verbose=False):
    try:
        docs = get_process_list(limit=50)
        if docs:
            process_events.insert_many(docs)
            if verbose:
                print(f"[PROCESS] Collected {len(docs)} running processes")
        return docs
    except Exception as e:
        if verbose:
            print(f"[PROCESS MONITOR ERROR] {e}")
        return []


if __name__ == "__main__":
    while True:
        collect_processes(verbose=True)
        time.sleep(10)
