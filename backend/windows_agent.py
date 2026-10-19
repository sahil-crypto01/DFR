import sys
import os
import time
import json
import hashlib
import queue
import threading
import urllib.request
import urllib.error
from pathlib import Path
from datetime import datetime, timezone

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace", line_buffering=True)
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace", line_buffering=True)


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

API_URL = os.getenv("MONITOR_API_URL", "").rstrip("/")


AGENT_TOKEN = os.getenv("MONITOR_AGENT_TOKEN", "").strip()
WATCH_FOLDER = os.getenv("MONITOR_FOLDER", "")

_last_events = {}
_lock = threading.Lock()
DEBOUNCE_SECONDS = 0.5

event_queue = queue.Queue()
stop_worker = threading.Event()


def should_process_event(event_type, path):
    now = time.time()
    key = (event_type, path)
    with _lock:
        last_time = _last_events.get(key, 0)
        if now - last_time < DEBOUNCE_SECONDS:
            return False
        _last_events[key] = now
        # Prune old cache entries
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
            with open(path, "rb") as file:
                for chunk in iter(lambda: file.read(65536), b""):
                    digest.update(chunk)
            return digest.hexdigest()
        except (PermissionError, OSError):
            if attempt < retries - 1:
                time.sleep(delay)
            else:
                return None
    return None


def event_worker():
    while not stop_worker.is_set() or not event_queue.empty():
        try:
            payload = event_queue.get(timeout=1)
        except queue.Empty:
            continue

        success = False
        backoff = 2
        max_retries = 5

        for attempt in range(max_retries):
            try:
                request = urllib.request.Request(
                    f"{API_URL}/agent/file-event",
                    data=json.dumps(payload).encode("utf-8"),
                    headers={
                        "Content-Type": "application/json",
                        "X-Agent-Token": AGENT_TOKEN,
                    },
                    method="POST",
                )
                with urllib.request.urlopen(request, timeout=20) as response:
                    print(f"[FILE EVENT SENT] {payload['event_type']}: {payload['file_path']} | HTTP {response.status}")
                    success = True
                    break
            except urllib.error.HTTPError as error:
                err_body = error.read().decode(errors="replace")
                print(f"[API ERROR] HTTP {error.code}: {err_body}")
                if error.code in (401, 403, 422):
                    break
            except Exception as error:
                print(f"[RETRY {attempt + 1}/{max_retries}] Send failed: {error}. Retrying in {backoff}s...")

            time.sleep(backoff)
            backoff = min(backoff * 2, 30)

        if not success:
            print(f"[DROPPED] Failed to send event after {max_retries} attempts: {payload.get('file_path')}")
        event_queue.task_done()


def queue_event(event_type, path, source_path=None, destination_path=None):
    if not API_URL or not AGENT_TOKEN:
        print("ERROR: Set MONITOR_API_URL and MONITOR_AGENT_TOKEN in backend/.env")
        return

    if not should_process_event(event_type, path):
        return

    hash_val = calculate_sha256(path) if event_type != "DELETED" else None

    payload = {
        "event_type": event_type,
        "file_path": str(path),
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "sha256": hash_val,
        "source_path": str(source_path) if source_path else None,
        "destination_path": str(destination_path) if destination_path else None,
    }

    event_queue.put(payload)


class FileMonitor(FileSystemEventHandler):
    def on_created(self, event):
        if not event.is_directory:
            queue_event("CREATED", event.src_path)

    def on_modified(self, event):
        if not event.is_directory:
            queue_event("MODIFIED", event.src_path)

    def on_deleted(self, event):
        if not event.is_directory:
            queue_event("DELETED", event.src_path)

    def on_moved(self, event):
        if not event.is_directory:
            queue_event(
                "MOVED",
                event.dest_path,
                source_path=event.src_path,
                destination_path=event.dest_path,
            )


def system_monitor_loop():
    while not stop_worker.is_set():
        try:
            from app.collector.system_monitoring import collect_system_information
            collect_system_information(verbose=False)
        except Exception as e:
            print(f"[SYSTEM MONITOR ERROR] {e}")
        stop_worker.wait(5)


def process_monitor_loop():
    while not stop_worker.is_set():
        try:
            from app.collector.process_monitor import collect_processes
            collect_processes(verbose=False)
        except Exception as e:
            print(f"[PROCESS MONITOR ERROR] {e}")
        stop_worker.wait(10)


def network_monitor_loop():
    while not stop_worker.is_set():
        try:
            from app.collector.network_monitor import collect_network_connections
            collect_network_connections(verbose=False)
        except Exception as e:
            print(f"[NETWORK MONITOR ERROR] {e}")
        stop_worker.wait(15)


def usb_monitor_loop():
    while not stop_worker.is_set():
        try:
            from app.collector.usb_monitor import monitor_usb
            monitor_usb()
        except Exception as e:
            print(f"[USB MONITOR ERROR] {e}")
        stop_worker.wait(5)


if __name__ == "__main__":
    if not API_URL.startswith("https://"):
        raise SystemExit("Set MONITOR_API_URL to your HTTPS Render backend URL.")

    if not AGENT_TOKEN:
        raise SystemExit("MONITOR_AGENT_TOKEN is missing from backend/.env")

    if not WATCH_FOLDER or not Path(WATCH_FOLDER).is_dir():
        raise SystemExit(f"Set MONITOR_FOLDER to an existing folder. Current: {WATCH_FOLDER}")

    print("=============================================================")
    print("   [DFRF] UNIFIED LIVE FORENSIC MONITORING AGENT            ")
    print("=============================================================")
    print(f" [OK] Target API URL : {API_URL}")
    print(f" [OK] Watched Folder : {WATCH_FOLDER}")
    print(" [OK] Live Monitors  : Files, System (CPU/RAM/Disk), Processes, Network, USB")
    print("=============================================================")

    # Start Event Worker
    worker_thread = threading.Thread(target=event_worker, daemon=True)
    worker_thread.start()

    # Start System Monitor (5s)
    sys_thread = threading.Thread(target=system_monitor_loop, daemon=True)
    sys_thread.start()

    # Start Process Monitor (10s)
    proc_thread = threading.Thread(target=process_monitor_loop, daemon=True)
    proc_thread.start()

    # Start Network Monitor (15s)
    net_thread = threading.Thread(target=network_monitor_loop, daemon=True)
    net_thread.start()

    # Start USB Monitor (5s)
    usb_thread = threading.Thread(target=usb_monitor_loop, daemon=True)
    usb_thread.start()

    # Start Watchdog File Observer
    observer = Observer()
    observer.schedule(FileMonitor(), WATCH_FOLDER, recursive=True)
    observer.start()

    print("\n[ACTIVE] Agent is running! Performing real-time forensic collection...")
    print("Press Ctrl+C to stop.\n")


    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print("\nStopping agent...")
        observer.stop()
    finally:
        observer.join()
        stop_worker.set()
        worker_thread.join(timeout=3)
        print("Agent stopped cleanly.")

