import psutil
import socket
import time
from datetime import datetime

from app.database.db import network_events


def get_process_name(pid):
    try:
        return psutil.Process(pid).name()
    except:
        return "Unknown"


def calculate_risk(remote_ip, remote_port):
    if not remote_ip:
        return "Low"

    # Example rules
    if remote_port in [22, 3389]:
        return "Medium"

    if remote_port not in [80, 443, 53]:
        return "High"

    return "Low"


def collect_network_connections(verbose=False):

    connections = psutil.net_connections(kind="inet")
    docs = []

    for conn in connections:

        try:
            local_ip = conn.laddr.ip if conn.laddr else ""
            local_port = conn.laddr.port if conn.laddr else ""

            remote_ip = conn.raddr.ip if conn.raddr else ""
            remote_port = conn.raddr.port if conn.raddr else ""

            process_name = get_process_name(conn.pid) if conn.pid else "System"

            document = {
                "pid": conn.pid,
                "process": process_name,
                "local_ip": local_ip,
                "local_port": local_port,
                "remote_ip": remote_ip,
                "remote_port": remote_port,
                "status": conn.status,
                "protocol": "TCP",
                "risk": calculate_risk(remote_ip, remote_port),
                "timestamp": datetime.now()
            }

            docs.append(document)

        except Exception:
            continue

    if docs:
        network_events.delete_many({})
        network_events.insert_many(docs)
        if verbose:
            print(f"[NETWORK] Synced {len(docs)} active network connections")



if __name__ == "__main__":

    while True:
        collect_network_connections()
        time.sleep(5)