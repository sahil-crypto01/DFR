import time
import psutil
from datetime import datetime

from app.database.db import process_events


def calculate_risk(cpu, memory_mb, path):
    """
    Simple risk analysis.
    """

    if cpu >= 80:
        return "High"

    if memory_mb >= 500:
        return "Medium"

    if path:
        lower_path = path.lower()

        if "/tmp/" in lower_path:
            return "High"

        if "/downloads/" in lower_path:
            return "Medium"

    return "Low"


def collect_processes(verbose=False):

    docs = []

    for process in psutil.process_iter([
        "pid",
        "name",
        "username",
        "exe",
        "status",
        "create_time"
    ]):

        try:

            cpu = process.cpu_percent(interval=None)

            memory = process.memory_info().rss / (1024 * 1024)

            path = process.info["exe"] or ""

            data = {
                "pid": process.info["pid"],
                "name": process.info["name"],
                "username": process.info["username"],
                "path": path,
                "status": process.info["status"],
                "cpu_usage": cpu,
                "memory_mb": round(memory, 2),
                "risk": calculate_risk(cpu, memory, path),
                "start_time": (
                    datetime.fromtimestamp(process.info["create_time"])
                    if process.info.get("create_time")
                    else datetime.now()
                ),
                "timestamp": datetime.now()
            }

            docs.append(data)

        except (
            psutil.NoSuchProcess,
            psutil.AccessDenied,
            psutil.ZombieProcess
        ):
            continue

    if docs:
        process_events.delete_many({})
        process_events.insert_many(docs)
        if verbose:
            print(f"[PROCESS] Synced {len(docs)} running processes")



if __name__ == "__main__":

    while True:

        collect_processes()

        time.sleep(5)