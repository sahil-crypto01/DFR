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

from dotenv import load_dotenv
from watchdog.observers import Observer
from watchdog.events import FileSystemEventHandler

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

API_URL = os.getenv("MONITOR_API_URL", "").rstrip("/")
AGENT_TOKEN = os.getenv("MONITOR_AGENT_TOKEN", "")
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
                    print(f"[SENT] {payload['event_type']}: {payload['file_path']} | HTTP {response.status}")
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


if __name__ == "__main__":
    if not API_URL.startswith("https://"):
        raise SystemExit("Set MONITOR_API_URL to your HTTPS Render backend URL.")

    if not AGENT_TOKEN:
        raise SystemExit("MONITOR_AGENT_TOKEN is missing from backend/.env")

    if not WATCH_FOLDER or not Path(WATCH_FOLDER).is_dir():
        raise SystemExit("Set MONITOR_FOLDER to an existing folder.")

    worker_thread = threading.Thread(target=event_worker, daemon=True)
    worker_thread.start()

    observer = Observer()
    observer.schedule(FileMonitor(), WATCH_FOLDER, recursive=True)
    observer.start()

    print(f"Monitoring: {WATCH_FOLDER}")
    print(f"Cloud API: {API_URL}")
    print("Press Ctrl+C to stop.")

    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print("\nStopping agent...")
        observer.stop()
    finally:
        observer.join()
        stop_worker.set()
        worker_thread.join(timeout=5)
        print("Agent stopped cleanly.")
