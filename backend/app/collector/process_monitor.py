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


def collect_processes():

    process_events.delete_many({})

    for process in psutil.process_iter([
        "pid",
        "name",
        "username",
        "exe",
        "status",
        "create_time"
    ]):

        try:

            cpu = process.cpu_percent(interval=0.1)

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
                "start_time": datetime.fromtimestamp(
                    process.info["create_time"]
                ),
                "timestamp": datetime.now()

            }

            process_events.insert_one(data)

            print("------------------------------------------")
            print(f"PID       : {data['pid']}")
            print(f"Process   : {data['name']}")
            print(f"CPU       : {data['cpu_usage']} %")
            print(f"Memory    : {data['memory_mb']} MB")
            print(f"Risk      : {data['risk']}")
            print("------------------------------------------")

        except (
            psutil.NoSuchProcess,
            psutil.AccessDenied,
            psutil.ZombieProcess
        ):
            continue


if __name__ == "__main__":

    while True:

        collect_processes()

        time.sleep(5)