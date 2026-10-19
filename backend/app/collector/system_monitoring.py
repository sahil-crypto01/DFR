import time
import socket
import platform
import getpass
import uuid
import psutil

from datetime import datetime

from app.database.db import system_events


# -----------------------------
# Get Local IP Address
# -----------------------------
def get_ip_address():

    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except:
        return "Unknown"


# -----------------------------
# Get MAC Address
# -----------------------------
def get_mac():

    mac = ":".join([
        "%02x" % ((uuid.getnode() >> ele) & 0xff)
        for ele in range(40, -8, -8)
    ])

    return mac.upper()


# -----------------------------
# Risk Detection
# -----------------------------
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


# -----------------------------
# Collect System Information
# -----------------------------
def collect_system_information(verbose=True):

    try:

        hostname = socket.gethostname()

        ip = get_ip_address()

        cpu = psutil.cpu_percent(interval=1)

        memory = psutil.virtual_memory()

        disk = psutil.disk_usage("/")

        boot_time = datetime.fromtimestamp(
            psutil.boot_time()
        )

        uptime = datetime.now() - boot_time

        users = [u.name for u in psutil.users()]

        interfaces = list(
            psutil.net_if_addrs().keys()
        )

        battery = psutil.sensors_battery()

        battery_percent = (
            battery.percent
            if battery
            else "Not Available"
        )

        cpu_freq = psutil.cpu_freq()
        user_name = getpass.getuser()
        os_sys = platform.system()

        data = {

            "hostname": hostname,
            "username": user_name,
            "user": user_name,
            "operating_system": os_sys,
            "os": os_sys,
            "os_version": platform.version(),
            "kernel": platform.release(),
            "processor": platform.processor(),


            "cpu_usage": cpu,

            "cpu_cores": psutil.cpu_count(),

            "cpu_frequency":

                round(cpu_freq.current, 2)

                if cpu_freq else 0,

            "ram_usage": memory.percent,

            "total_ram_gb":

                round(memory.total / (1024**3), 2),

            "used_ram_gb":

                round(memory.used / (1024**3), 2),

            "free_ram_gb":

                round(memory.available / (1024**3), 2),

            "disk_usage": disk.percent,

            "total_disk_gb":

                round(disk.total / (1024**3), 2),

            "used_disk_gb":

                round(disk.used / (1024**3), 2),

            "free_disk_gb":

                round(disk.free / (1024**3), 2),

            "boot_time": boot_time,

            "uptime": str(uptime).split(".")[0],

            "logged_users": users,

            "network_interfaces": interfaces,

            "ip_address": ip,

            "mac_address": get_mac(),

            "battery": battery_percent,

            "risk":

                calculate_risk(
                    cpu,
                    memory.percent,
                    disk.percent
                ),

            "timestamp": datetime.now()

        }

        # Keep only latest snapshot
        system_events.delete_many({})

        system_events.insert_one(data)

        if verbose:
            print("\n==============================================")
            print(" LIVE SYSTEM MONITOR ")
            print("==============================================")
            print(f"Hostname        : {hostname}")
            print(f"User            : {data['username']}")
            print(f"Operating System: {data['operating_system']}")
            print(f"Kernel          : {data['kernel']}")
            print(f"IP Address      : {ip}")
            print(f"MAC Address     : {data['mac_address']}")
            print("----------------------------------------------")
            print(f"CPU Usage       : {cpu}%")
            print(f"RAM Usage       : {memory.percent}%")
            print(f"Disk Usage      : {disk.percent}%")
            print("==============================================")
        else:
            print(f"[SYSTEM] CPU: {cpu}% | RAM: {memory.percent}% | Disk: {disk.percent}%")


    except Exception as e:

        print(f"\nSystem Monitor Error : {e}")


# -----------------------------
# Main
# -----------------------------
if __name__ == "__main__":

    while True:

        collect_system_information()

        time.sleep(10)