import psutil
import time
from datetime import datetime, timezone

from app.database.db import network_events


def get_process_name(pid):
    try:
        return psutil.Process(pid).name()
    except Exception:
        return "System"


def calculate_risk(remote_ip, remote_port):
    if not remote_ip or remote_ip.startswith("127.") or remote_ip in ["::1", "0.0.0.0"]:
        return "Low"

    # Known sensitive ports
    if remote_port in [22, 3389, 4444, 1337]:
        return "High"

    if remote_port in [80, 443, 53, 8080, 8443]:
        return "Low"

    return "Medium"


def get_network_list(limit=60):
    """Snapshot active network socket connections via psutil"""
    docs = []
    now = datetime.now(timezone.utc)

    try:
        connections = psutil.net_connections(kind="inet")
    except Exception:
        return []

    for conn in connections:
        try:
            local_ip = conn.laddr.ip if conn.laddr else ""
            local_port = conn.laddr.port if conn.laddr else None

            remote_ip = conn.raddr.ip if conn.raddr else ""
            remote_port = conn.raddr.port if conn.raddr else None

            proc_name = get_process_name(conn.pid) if conn.pid else "System"

            docs.append({
                "pid": conn.pid,
                "process": proc_name,
                "local_ip": local_ip,
                "local_port": local_port,
                "remote_ip": remote_ip,
                "remote_port": remote_port,
                "status": conn.status,
                "protocol": "TCP" if conn.type == 1 else "UDP",
                "risk": calculate_risk(remote_ip, remote_port),
                "timestamp": now
            })
        except Exception:
            continue

    return docs[:limit]


def collect_network_connections(verbose=False):
    try:
        docs = get_network_list(limit=50)
        if docs:
            network_events.insert_many(docs)
            if verbose:
                print(f"[NETWORK] Collected {len(docs)} active network sockets")
        return docs
    except Exception as e:
        if verbose:
            print(f"[NETWORK MONITOR ERROR] {e}")
        return []


if __name__ == "__main__":
    while True:
        collect_network_connections(verbose=True)
        time.sleep(15)
