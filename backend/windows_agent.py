import sys
import os
import time
import json
import hashlib
import queue
import threading
import urllib.request
import urllib.error
import socket
from pathlib import Path
from datetime import datetime, timezone

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace", line_buffering=True)
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace", line_buffering=True)

# Locate and load environment
current_file = Path(__file__).resolve()
possible_envs = [
    current_file.parent / ".env",
    current_file.parent / "backend" / ".env",
    current_file.parents[1] / "backend" / ".env" if len(current_file.parents) > 1 else None,
    Path.cwd() / "backend" / ".env",
    Path.cwd() / ".env",
]
env_file = next((p for p in possible_envs if p and p.is_file()), None)

from dotenv import load_dotenv
if env_file:
    load_dotenv(env_file, override=True)
else:
    load_dotenv()

backend_dir = current_file.parent if current_file.parent.name == "backend" else current_file.parent / "backend"
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from watchdog.observers import Observer
from watchdog.events import FileSystemEventHandler

API_URL = os.getenv("MONITOR_API_URL", "https://dfrf-2rk5.onrender.com").rstrip("/")
AGENT_TOKEN = os.getenv("MONITOR_AGENT_TOKEN", "").strip()
WATCH_FOLDER = os.getenv("MONITOR_FOLDER", "")

_last_events = {}
_lock = threading.Lock()
DEBOUNCE_SECONDS = 0.5

event_queue = queue.Queue(maxsize=1000)
stop_worker = threading.Event()
AGENT_ID = f"agent-{socket.gethostname()}-{os.getpid()}"


def send_api_request(endpoint: str, payload: dict, retries: int = 3) -> bool:
    """Send JSON payload to backend REST API with bounded exponential backoff"""
    if not API_URL or not AGENT_TOKEN:
        print("[AGENT CONFIG ERROR] MONITOR_API_URL or MONITOR_AGENT_TOKEN missing.")
        return False

    url = f"{API_URL}{endpoint}"
    data_bytes = json.dumps(payload, default=str).encode("utf-8")
    backoff = 1.5

    for attempt in range(retries):
        try:
            req = urllib.request.Request(
                url,
                data=data_bytes,
                headers={
                    "Content-Type": "application/json",
                    "X-Agent-Token": AGENT_TOKEN,
                },
                method="POST"
            )
            with urllib.request.urlopen(req, timeout=15) as resp:
                if resp.status in (200, 201, 202):
                    return True
        except urllib.error.HTTPError as he:
            body = he.read().decode(errors="replace")
            print(f"[HTTP {he.code}] {endpoint} failed: {body[:120]}")
            if he.code in (401, 403, 422):
                return False  # Non-retryable
        except Exception as e:
            if attempt == retries - 1:
                print(f"[NETWORK ERROR] Failed sending to {endpoint}: {e}")

        time.sleep(backoff)
        backoff = min(backoff * 2, 10)

    return False


def should_process_event(event_type, path):
    now = time.time()
    key = (event_type, path)
    with _lock:
        last_time = _last_events.get(key, 0)
        if now - last_time < DEBOUNCE_SECONDS:
            return False
        _last_events[key] = now
        if len(_last_events) > 1000:
            cutoff = now - 60
            for k in list(_last_events.keys()):
                if _last_events[k] < cutoff:
                    del _last_events[k]
        return True


def calculate_sha256(path, retries=4, delay=0.15):
    try:
        p = Path(path)
        if not p.is_file():
            return None
    except Exception:
        return None

    for attempt in range(retries):
        try:
            digest = hashlib.sha256()
            with open(path, "rb") as f:
                for chunk in iter(lambda: f.read(65536), b""):
                    digest.update(chunk)
            return digest.hexdigest()
        except (PermissionError, OSError):
            if attempt < retries - 1:
                time.sleep(delay)
            else:
                return None
    return None


def file_event_worker():
    """Worker thread that drains file events and transmits them over HTTP"""
    while not stop_worker.is_set() or not event_queue.empty():
        try:
            payload = event_queue.get(timeout=1)
        except queue.Empty:
            continue

        success = send_api_request("/agent/file-event", payload, retries=4)
        if success:
            print(f"[FILE EVENT SENT] {payload['event_type']}: {payload['file_path']}")
        else:
            print(f"[DROPPED EVENT] {payload['event_type']}: {payload['file_path']}")
        event_queue.task_done()


def queue_file_event(event_type, path, source_path=None, destination_path=None):
    if not should_process_event(event_type, path):
        return

    hash_val = calculate_sha256(path) if event_type != "DELETED" else None
    p = Path(path)
    file_size = None
    if event_type != "DELETED":
        try:
            file_size = p.stat().st_size if p.is_file() else None
        except Exception:
            pass

    payload = {
        "event_type": event_type,
        "file_path": str(path),
        "file_name": p.name or str(path),
        "file_extension": p.suffix.lower() if p.suffix else "",
        "file_size": file_size,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "sha256": hash_val,
        "source_path": str(source_path) if source_path else None,
        "destination_path": str(destination_path) if destination_path else None,
        "hostname": socket.gethostname(),
    }

    try:
        event_queue.put_nowait(payload)
    except queue.Full:
        print("[QUEUE FULL] Dropping file event to prevent unbounded memory growth.")


class FileMonitorHandler(FileSystemEventHandler):
    def on_created(self, event):
        if not event.is_directory:
            queue_file_event("CREATED", event.src_path)

    def on_modified(self, event):
        if not event.is_directory:
            queue_file_event("MODIFIED", event.src_path)

    def on_deleted(self, event):
        if not event.is_directory:
            queue_file_event("DELETED", event.src_path)

    def on_moved(self, event):
        if not event.is_directory:
            queue_file_event(
                "MOVED",
                event.dest_path,
                source_path=event.src_path,
                destination_path=event.dest_path,
            )


# -------------------------------------------------------------
# Background Monitoring Loops
# -------------------------------------------------------------

def heartbeat_loop():
    while not stop_worker.is_set():
        try:
            payload = {
                "agent_id": AGENT_ID,
                "hostname": socket.gethostname(),
                "ip_address": socket.gethostbyname(socket.gethostname()) if hasattr(socket, "gethostbyname") else "127.0.0.1",
                "version": "2.0.0",
                "monitored_folder": WATCH_FOLDER,
                "active_monitors": ["File", "Process", "System", "Network", "USB", "Log"],
                "timestamp": datetime.now(timezone.utc).isoformat()
            }
            send_api_request("/agent/heartbeat", payload, retries=2)
        except Exception as e:
            print(f"[HEARTBEAT ERROR] {e}")
        stop_worker.wait(25)


def system_monitor_loop():
    from app.collector.system_monitoring import get_system_metrics
    while not stop_worker.is_set():
        try:
            metrics = get_system_metrics()
            if metrics:
                metrics["timestamp"] = metrics["timestamp"].isoformat()
                send_api_request("/agent/system-event", metrics, retries=2)
                print(f"[SYSTEM SENT] CPU: {metrics['cpu_usage']}% | RAM: {metrics['ram_usage']}% | Disk: {metrics['disk_usage']}%")
        except Exception as e:
            print(f"[SYSTEM MONITOR ERROR] {e}")
        stop_worker.wait(10)


def process_monitor_loop():
    from app.collector.process_monitor import get_process_list
    while not stop_worker.is_set():
        try:
            procs = get_process_list(limit=30)
            if procs:
                # Format datetimes
                for p in procs:
                    if isinstance(p.get("start_time"), datetime):
                        p["start_time"] = p["start_time"].isoformat()
                    if isinstance(p.get("timestamp"), datetime):
                        p["timestamp"] = p["timestamp"].isoformat()

                payload = {
                    "processes": procs,
                    "hostname": socket.gethostname()
                }
                send_api_request("/agent/process-events", payload, retries=2)
                print(f"[PROCESS SENT] Synced {len(procs)} active processes")
        except Exception as e:
            print(f"[PROCESS MONITOR ERROR] {e}")
        stop_worker.wait(15)


def network_monitor_loop():
    from app.collector.network_monitor import get_network_list
    while not stop_worker.is_set():
        try:
            conns = get_network_list(limit=35)
            if conns:
                for c in conns:
                    if isinstance(c.get("timestamp"), datetime):
                        c["timestamp"] = c["timestamp"].isoformat()

                payload = {
                    "connections": conns,
                    "hostname": socket.gethostname()
                }
                send_api_request("/agent/network-events", payload, retries=2)
                print(f"[NETWORK SENT] Synced {len(conns)} active socket connections")
        except Exception as e:
            print(f"[NETWORK MONITOR ERROR] {e}")
        stop_worker.wait(20)


def usb_monitor_loop():
    from app.collector.usb_monitor import scan_usb_changes
    while not stop_worker.is_set():
        try:
            usb_events_list = scan_usb_changes()
            for ev in usb_events_list:
                if isinstance(ev.get("timestamp"), datetime):
                    ev["timestamp"] = ev["timestamp"].isoformat()
                ev["hostname"] = socket.gethostname()
                send_api_request("/agent/usb-event", ev, retries=3)
                print(f"[USB EVENT SENT] {ev['event']}: {ev['device']} ({ev['mount_point']})")
        except Exception as e:
            print(f"[USB MONITOR ERROR] {e}")
        stop_worker.wait(5)


def log_monitor_loop():
    from app.collector.log_monitor import read_system_logs
    while not stop_worker.is_set():
        try:
            logs = read_system_logs()
            if logs:
                for l in logs:
                    if isinstance(l.get("timestamp"), datetime):
                        l["timestamp"] = l["timestamp"].isoformat()

                payload = {
                    "logs": logs,
                    "hostname": socket.gethostname()
                }
                send_api_request("/agent/log-events", payload, retries=2)
                print(f"[LOG SENT] Transmitted {len(logs)} system log entries")
        except Exception as e:
            print(f"[LOG MONITOR ERROR] {e}")
        stop_worker.wait(30)


# -------------------------------------------------------------
# Main Execution Entrypoint
# -------------------------------------------------------------

if __name__ == "__main__":
    if not API_URL.startswith("http://") and not API_URL.startswith("https://"):
        raise SystemExit("Set MONITOR_API_URL to your backend URL (e.g. https://dfrf-2rk5.onrender.com).")

    if not AGENT_TOKEN:
        raise SystemExit("MONITOR_AGENT_TOKEN is missing from .env")

    # If watched folder does not exist, try creating it or prompt
    if not WATCH_FOLDER:
        WATCH_FOLDER = str(Path.home() / "Desktop" / "forensic_test")
    
    watch_path = Path(WATCH_FOLDER)
    if not watch_path.exists():
        try:
            watch_path.mkdir(parents=True, exist_ok=True)
            print(f"[INFO] Created watch directory: {WATCH_FOLDER}")
        except Exception:
            pass

    print("=============================================================")
    print("   [DFRF] UNIFIED LIVE FORENSIC MONITORING AGENT v2.0       ")
    print("=============================================================")
    print(f" [OK] Target API URL : {API_URL}")
    print(f" [OK] Agent Token    : {'*' * (len(AGENT_TOKEN) - 4) + AGENT_TOKEN[-4:]}")
    print(f" [OK] Watched Folder : {WATCH_FOLDER}")
    print(" [OK] Live Monitors  : Heartbeat, Files, System, Processes, Network, USB, Logs")
    print("=============================================================")

    # 1. Start Event Worker (Files)
    worker_thread = threading.Thread(target=file_event_worker, daemon=True, name="FileWorker")
    worker_thread.start()

    # 2. Start Heartbeat (25s)
    hb_thread = threading.Thread(target=heartbeat_loop, daemon=True, name="HeartbeatThread")
    hb_thread.start()

    # 3. Start System Monitor (10s)
    sys_thread = threading.Thread(target=system_monitor_loop, daemon=True, name="SystemThread")
    sys_thread.start()

    # 4. Start Process Monitor (15s)
    proc_thread = threading.Thread(target=process_monitor_loop, daemon=True, name="ProcessThread")
    proc_thread.start()

    # 5. Start Network Monitor (20s)
    net_thread = threading.Thread(target=network_monitor_loop, daemon=True, name="NetworkThread")
    net_thread.start()

    # 6. Start USB Monitor (5s)
    usb_thread = threading.Thread(target=usb_monitor_loop, daemon=True, name="USBThread")
    usb_thread.start()

    # 7. Start Log Monitor (30s)
    log_thread = threading.Thread(target=log_monitor_loop, daemon=True, name="LogThread")
    log_thread.start()

    # 8. Start Watchdog File Observer
    observer = Observer()
    observer.schedule(FileMonitorHandler(), str(WATCH_FOLDER), recursive=True)
    observer.start()

    print("\n[ACTIVE] All 7 forensic collection engines running in real time!")
    print("Press Ctrl+C to terminate agent.\n")

    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print("\nStopping forensic monitoring agent...")
        observer.stop()
    finally:
        observer.join()
        stop_worker.set()
        worker_thread.join(timeout=3)
        print("Agent shut down cleanly.")
