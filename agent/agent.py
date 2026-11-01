"""
Digital Forensic Readiness Framework (DFRF)
Unified Cross-Platform Forensic Monitoring Agent (Windows & Linux)

Features:
- Real-time filesystem watchdog with cryptographic SHA-256 hash calculation
- Real process execution & telemetry monitoring via psutil
- Real network socket connection sampling
- Removable media (USB) insertion and removal detection
- System event log auditing (Windows Event Logs / Linux Syslog)
- Continuous agent heartbeat transmission
- Automatic forensic session binding and event tagging
"""

import os
import sys
import time
import json
import socket
import hashlib
import platform
import subprocess
import threading
import queue
import urllib.request
import urllib.error
from pathlib import Path
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any

# Ensure UTF-8 output across platforms
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace", line_buffering=True)
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace", line_buffering=True)

# Try importing watchdog and psutil
try:
    import psutil
except ImportError:
    print("[ERROR] 'psutil' is required. Install it using: pip install psutil")
    sys.exit(1)

try:
    from watchdog.observers import Observer
    from watchdog.events import FileSystemEventHandler
except ImportError:
    print("[ERROR] 'watchdog' is required. Install it using: pip install watchdog")
    sys.exit(1)


# ---------------------------------------------------------------------------
# Configuration Loader
# ---------------------------------------------------------------------------
CURRENT_DIR = Path(__file__).resolve().parent
CONFIG_PATH = CURRENT_DIR / "config.json"

DEFAULT_CONFIG = {
    "api_url": "https://dfrf-2rk5.onrender.com",
    "agent_token": "",
    "monitored_folder": str(Path.home() / "forensic_test"),
    "heartbeat_interval_seconds": 15,
    "system_interval_seconds": 15,
    "process_interval_seconds": 10,
    "network_interval_seconds": 15,
    "usb_interval_seconds": 5,
    "log_interval_seconds": 15
}

def load_config() -> dict:
    cfg = DEFAULT_CONFIG.copy()
    if CONFIG_PATH.is_file():
        try:
            with open(CONFIG_PATH, "r", encoding="utf-8") as f:
                loaded = json.load(f)
                cfg.update(loaded)
        except Exception as e:
            print(f"[WARN] Failed to parse config.json: {e}")

    # Environment variable overrides
    if os.getenv("MONITOR_API_URL"):
        cfg["api_url"] = os.getenv("MONITOR_API_URL").strip()
    if os.getenv("MONITOR_AGENT_TOKEN"):
        cfg["agent_token"] = os.getenv("MONITOR_AGENT_TOKEN").strip()
    if os.getenv("MONITOR_FOLDER"):
        cfg["monitored_folder"] = os.getenv("MONITOR_FOLDER").strip()

    return cfg

CONFIG = load_config()
API_URL = CONFIG["api_url"].rstrip("/")
AGENT_TOKEN = CONFIG["agent_token"]
WATCH_FOLDER = Path(CONFIG["monitored_folder"]).resolve()

HOSTNAME = socket.gethostname()
OS_PLATFORM = platform.system()
AGENT_ID = f"agent-{HOSTNAME}-{OS_PLATFORM.lower()}"
AGENT_VERSION = "2.2.0"

stop_event = threading.Event()
event_queue = queue.Queue(maxsize=1000)


# ---------------------------------------------------------------------------
# HTTP Communication Helper
# ---------------------------------------------------------------------------
def send_api_request(endpoint: str, payload: dict, retries: int = 3) -> bool:
    """Send JSON payload to backend REST API with bounded exponential backoff"""
    if not API_URL or not AGENT_TOKEN:
        print("[AGENT CONFIG ERROR] api_url or agent_token missing in config.")
        return False

    url = f"{API_URL}{endpoint}"
    data = json.dumps(payload, default=str).encode("utf-8")
    headers = {
        "Content-Type": "application/json",
        "X-Agent-Token": AGENT_TOKEN,
        "User-Agent": f"DFRF-Forensic-Agent/{AGENT_VERSION} ({OS_PLATFORM})",
    }

    for attempt in range(1, retries + 1):
        try:
            req = urllib.request.Request(url, data=data, headers=headers, method="POST")
            with urllib.request.urlopen(req, timeout=12) as resp:
                if 200 <= resp.status < 300:
                    return True
                print(f"[WARN] API {endpoint} returned status {resp.status}")
        except urllib.error.HTTPError as e:
            try:
                err_body = e.read().decode("utf-8")
            except Exception:
                err_body = str(e)
            print(f"[HTTP {e.code}] {endpoint} failed (attempt {attempt}/{retries}): {err_body}")
            if e.code in [401, 403]:
                return False
        except urllib.error.URLError as e:
            print(f"[CONNECT ERROR] {endpoint} unreachable (attempt {attempt}/{retries}): {e.reason}")
        except Exception as e:
            print(f"[REQUEST ERROR] {endpoint} (attempt {attempt}/{retries}): {e}")

        if attempt < retries:
            time.sleep(2 ** attempt)

    return False


def get_local_ip() -> str:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            return s.getsockname()[0]
    except Exception:
        return "127.0.0.1"


# ---------------------------------------------------------------------------
# Cryptographic File Watchdog & Hashing
# ---------------------------------------------------------------------------
_last_file_events: Dict[str, float] = {}
_file_lock = threading.Lock()
DEBOUNCE_SECONDS = 0.5

def calculate_sha256(file_path: Path, max_retries: int = 4) -> str:
    """Compute cryptographic SHA-256 hash of a file with backoff for file locks"""
    if not file_path.is_file():
        return ""
    for attempt in range(max_retries):
        try:
            h = hashlib.sha256()
            with open(file_path, "rb") as f:
                while chunk := f.read(65536):
                    h.update(chunk)
            return h.hexdigest()
        except (PermissionError, OSError):
            time.sleep(0.15 * (attempt + 1))
        except Exception:
            return ""
    return ""


class ForensicFileEventHandler(FileSystemEventHandler):
    def _handle(self, event_type: str, src_path: str, dest_path: Optional[str] = None):
        target = dest_path or src_path
        p = Path(target)
        now = time.time()

        # Filter temp / swap / git internal files
        p_str = str(p)
        if any(ign in p_str for ign in [".tmp", ".crdownload", "~$", ".git", "__pycache__"]):
            return

        with _file_lock:
            last = _last_file_events.get(p_str, 0)
            if now - last < DEBOUNCE_SECONDS:
                return
            _last_file_events[p_str] = now

        sha256 = ""
        file_size = 0
        if event_type != "DELETED" and p.is_file():
            sha256 = calculate_sha256(p)
            try:
                file_size = p.stat().st_size
            except Exception:
                file_size = 0

        payload = {
            "event_type": event_type,
            "file_path": str(p),
            "file_name": p.name,
            "file_extension": p.suffix,
            "file_size": file_size,
            "sha256": sha256,
            "source_path": src_path if dest_path else None,
            "destination_path": dest_path,
            "hostname": HOSTNAME,
            "timestamp": datetime.now(timezone.utc).isoformat()
        }

        try:
            event_queue.put_nowait(("/agent/file-event", payload))
            print(f"[FILE EVENT] {event_type} => {p.name} (SHA-256: {sha256[:12]}...)")
        except queue.Full:
            print("[WARN] Forensic event queue full, dropping event")

    def on_created(self, event):
        if not event.is_directory:
            self._handle("CREATED", event.src_path)

    def on_modified(self, event):
        if not event.is_directory:
            self._handle("MODIFIED", event.src_path)

    def on_deleted(self, event):
        if not event.is_directory:
            self._handle("DELETED", event.src_path)

    def on_moved(self, event):
        if not event.is_directory:
            self._handle("MOVED", event.src_path, event.dest_path)


# ---------------------------------------------------------------------------
# Background Worker: Queue Consumer
# ---------------------------------------------------------------------------
def queue_worker():
    while not stop_event.is_set():
        try:
            endpoint, payload = event_queue.get(timeout=1.0)
            send_api_request(endpoint, payload)
            event_queue.task_done()
        except queue.Empty:
            continue
        except Exception as e:
            print(f"[WORKER ERROR] {e}")


# ---------------------------------------------------------------------------
# Collector Thread: Heartbeat Telemetry
# ---------------------------------------------------------------------------
def heartbeat_worker(interval: int):
    local_ip = get_local_ip()
    while not stop_event.is_set():
        payload = {
            "agent_id": AGENT_ID,
            "hostname": HOSTNAME,
            "ip_address": local_ip,
            "version": AGENT_VERSION,
            "monitored_folder": str(WATCH_FOLDER),
            "active_monitors": ["Filesystem", "Processes", "System", "Sockets", "USB", "Logs"],
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
        send_api_request("/agent/heartbeat", payload, retries=1)
        stop_event.wait(interval)


# ---------------------------------------------------------------------------
# Collector Thread: Host System Telemetry
# ---------------------------------------------------------------------------
def system_worker(interval: int):
    while not stop_event.is_set():
        try:
            cpu = psutil.cpu_percent(interval=1)
            vm = psutil.virtual_memory()
            disk = psutil.disk_usage(str(WATCH_FOLDER) if WATCH_FOLDER.exists() else ("C:\\" if OS_PLATFORM == "Windows" else "/"))

            boot_ts = psutil.boot_time()
            uptime_sec = int(time.time() - boot_ts)
            hours, rem = divmod(uptime_sec, 3600)
            mins, _ = divmod(rem, 60)
            uptime_str = f"{hours}h {mins}m"

            try:
                user = psutil.users()[0].name if psutil.users() else os.getlogin()
            except Exception:
                user = os.environ.get("USERNAME") or os.environ.get("USER", "System")

            payload = {
                "hostname": HOSTNAME,
                "username": user,
                "operating_system": f"{OS_PLATFORM} {platform.release()}",
                "cpu_usage": float(cpu),
                "ram_usage": float(vm.percent),
                "disk_usage": float(disk.percent),
                "total_ram_gb": round(vm.total / (1024**3), 2),
                "used_ram_gb": round(vm.used / (1024**3), 2),
                "free_ram_gb": round(vm.available / (1024**3), 2),
                "total_disk_gb": round(disk.total / (1024**3), 2),
                "used_disk_gb": round(disk.used / (1024**3), 2),
                "free_disk_gb": round(disk.free / (1024**3), 2),
                "uptime": uptime_str,
                "ip_address": get_local_ip(),
                "risk": "Critical" if (cpu > 90 or vm.percent > 90) else "Low",
                "timestamp": datetime.now(timezone.utc).isoformat()
            }
            send_api_request("/agent/system-event", payload, retries=2)
        except Exception as e:
            print(f"[SYSTEM TELEMETRY ERROR] {e}")

        stop_event.wait(interval)


# ---------------------------------------------------------------------------
# Collector Thread: Real Process Execution
# ---------------------------------------------------------------------------
def process_worker(interval: int):
    while not stop_event.is_set():
        try:
            procs = []
            for p in psutil.process_iter(["pid", "name", "username", "cpu_percent", "memory_percent", "status", "create_time"]):
                try:
                    info = p.info
                    name = info.get("name") or "Unknown"
                    p_name_lower = name.lower()

                    # Forensic risk evaluation
                    risk = "Low"
                    if any(sus in p_name_lower for sus in ["powershell", "cmd.exe", "bash", "nc", "ncat", "mimikatz", "psexec"]):
                        risk = "High"

                    procs.append({
                        "pid": info["pid"],
                        "name": name,
                        "username": info.get("username") or "SYSTEM",
                        "status": info.get("status") or "RUNNING",
                        "cpu_usage": round(info.get("cpu_percent") or 0.0, 1),
                        "memory_mb": round((info.get("memory_percent") or 0.0) * 160, 1),
                        "risk": risk,
                        "hostname": HOSTNAME,
                        "timestamp": datetime.now(timezone.utc).isoformat()
                    })
                except (psutil.NoSuchProcess, psutil.AccessDenied):
                    continue

            if procs:
                # Sample top 20 by CPU and memory
                procs.sort(key=lambda x: (x["risk"] == "High", x["cpu_usage"], x["memory_mb"]), reverse=True)
                sample = procs[:25]
                send_api_request("/agent/process-events", {"processes": sample, "hostname": HOSTNAME}, retries=2)
        except Exception as e:
            print(f"[PROCESS MONITOR ERROR] {e}")

        stop_event.wait(interval)


# ---------------------------------------------------------------------------
# Collector Thread: Real Network Sockets
# ---------------------------------------------------------------------------
def network_worker(interval: int):
    while not stop_event.is_set():
        try:
            conns = []
            for c in psutil.net_connections(kind="inet"):
                try:
                    if not c.laddr:
                        continue
                    l_ip, l_port = c.laddr.ip, c.laddr.port
                    r_ip, r_port = (c.raddr.ip, c.raddr.port) if c.raddr else ("", 0)

                    # Assess risk for external non-standard ports
                    risk = "Low"
                    if r_ip and not r_ip.startswith(("127.", "192.168.", "10.", "172.16.")):
                        risk = "Medium"
                        if r_port in [4444, 1337, 8888, 6667, 31337]:
                            risk = "High"

                    conns.append({
                        "pid": c.pid or 0,
                        "process": f"PID-{c.pid}" if c.pid else "System",
                        "local_ip": l_ip,
                        "local_port": l_port,
                        "remote_ip": r_ip,
                        "remote_port": r_port or None,
                        "status": c.status or "NONE",
                        "protocol": "TCP" if c.type == socket.SOCK_STREAM else "UDP",
                        "risk": risk,
                        "hostname": HOSTNAME,
                        "timestamp": datetime.now(timezone.utc).isoformat()
                    })
                except Exception:
                    continue

            if conns:
                # Sample up to 30 active sockets, prioritizing remote connections
                conns.sort(key=lambda x: (x["risk"] == "High", x["risk"] == "Medium", bool(x["remote_ip"])), reverse=True)
                sample = conns[:30]
                send_api_request("/agent/network-events", {"connections": sample, "hostname": HOSTNAME}, retries=2)
        except (psutil.AccessDenied, PermissionError):
            pass
        except Exception as e:
            print(f"[NETWORK MONITOR ERROR] {e}")

        stop_event.wait(interval)


# ---------------------------------------------------------------------------
# Collector Thread: USB Removable Media Watchdog
# ---------------------------------------------------------------------------
def usb_worker(interval: int):
    known_drives = set()
    try:
        for p in psutil.disk_partitions(all=True):
            if "removable" in p.opts.lower() or "cdrom" in p.opts.lower() or (OS_PLATFORM != "Windows" and "/media" in p.mountpoint):
                known_drives.add(p.device)
    except Exception:
        pass

    while not stop_event.is_set():
        try:
            current_drives = {}
            for p in psutil.disk_partitions(all=True):
                is_removable = "removable" in p.opts.lower() or "cdrom" in p.opts.lower()
                if OS_PLATFORM != "Windows" and ("/media" in p.mountpoint or "/mnt" in p.mountpoint):
                    is_removable = True

                if is_removable:
                    current_drives[p.device] = p

            # Detect Insertions
            for dev, part in current_drives.items():
                if dev not in known_drives:
                    print(f"[USB DETECTED] Removable drive attached: {dev} at {part.mountpoint}")
                    payload = {
                        "event": "CONNECTED",
                        "device": dev,
                        "mount_point": part.mountpoint,
                        "filesystem": part.fstype,
                        "risk": "High",
                        "hostname": HOSTNAME,
                        "timestamp": datetime.now(timezone.utc).isoformat()
                    }
                    send_api_request("/agent/usb-event", payload, retries=3)
                    known_drives.add(dev)

            # Detect Removals
            for dev in list(known_drives):
                if dev not in current_drives:
                    print(f"[USB REMOVED] Removable drive detached: {dev}")
                    payload = {
                        "event": "REMOVED",
                        "device": dev,
                        "mount_point": "",
                        "filesystem": "",
                        "risk": "High",
                        "hostname": HOSTNAME,
                        "timestamp": datetime.now(timezone.utc).isoformat()
                    }
                    send_api_request("/agent/usb-event", payload, retries=3)
                    known_drives.remove(dev)
        except Exception as e:
            print(f"[USB MONITOR ERROR] {e}")

        stop_event.wait(interval)


# ---------------------------------------------------------------------------
# Collector Thread: System Event Logs Auditing
# ---------------------------------------------------------------------------
def log_worker(interval: int):
    while not stop_event.is_set():
        try:
            logs = []
            if OS_PLATFORM == "Windows":
                # Sample recent Windows Security or System events via wevtutil or PowerShell
                cmd = ["powershell", "-NoProfile", "-Command", "Get-WinEvent -LogName Application -MaxEvents 5 | Select-Object TimeCreated, Id, LevelDisplayName, Message | ConvertTo-Json"]
                res = subprocess.run(cmd, capture_output=True, text=True, timeout=10)
                if res.returncode == 0 and res.stdout.strip():
                    data = json.loads(res.stdout)
                    items = data if isinstance(data, list) else [data]
                    for item in items:
                        logs.append({
                            "log": item.get("Message", "Windows Event"),
                            "message": item.get("Message", "Windows Application Event"),
                            "source": "Application",
                            "level": item.get("LevelDisplayName", "INFO").upper(),
                            "event_id": str(item.get("Id", "")),
                            "hostname": HOSTNAME,
                            "timestamp": datetime.now(timezone.utc).isoformat()
                        })
            else:
                # Linux fallback: read last lines of syslog or auth.log
                syslog_path = Path("/var/log/syslog")
                if syslog_path.is_file():
                    with open(syslog_path, "r", encoding="utf-8", errors="ignore") as f:
                        lines = f.readlines()[-5:]
                        for line in lines:
                            logs.append({
                                "log": line.strip(),
                                "message": line.strip(),
                                "source": "Syslog",
                                "level": "INFO",
                                "event_id": "SYSLOG",
                                "hostname": HOSTNAME,
                                "timestamp": datetime.now(timezone.utc).isoformat()
                            })

            if logs:
                send_api_request("/agent/log-events", {"logs": logs, "hostname": HOSTNAME}, retries=2)
        except Exception:
            pass

        stop_event.wait(interval)


# ---------------------------------------------------------------------------
# Main Agent Supervisor
# ---------------------------------------------------------------------------
def main():
    print("==================================================================")
    print("      DFRF - UNIFIED FORENSIC READINESS MONITORING AGENT         ")
    print("==================================================================")
    print(f"[*] Agent ID:         {AGENT_ID}")
    print(f"[*] Hostname:         {HOSTNAME}")
    print(f"[*] Operating System: {OS_PLATFORM} {platform.release()}")
    print(f"[*] API Target:       {API_URL}")
    print(f"[*] Monitored Folder: {WATCH_FOLDER}")
    print("==================================================================")

    # Ensure monitored directory exists
    WATCH_FOLDER.mkdir(parents=True, exist_ok=True)
    print(f"[+] Monitored directory ready: {WATCH_FOLDER}")

    # Launch Queue Consumer
    t_queue = threading.Thread(target=queue_worker, daemon=True, name="QueueWorker")
    t_queue.start()

    # Launch Telemetry Collectors
    threads = [
        threading.Thread(target=heartbeat_worker, args=(CONFIG.get("heartbeat_interval_seconds", 15),), daemon=True, name="HeartbeatCollector"),
        threading.Thread(target=system_worker, args=(CONFIG.get("system_interval_seconds", 15),), daemon=True, name="SystemCollector"),
        threading.Thread(target=process_worker, args=(CONFIG.get("process_interval_seconds", 10),), daemon=True, name="ProcessCollector"),
        threading.Thread(target=network_worker, args=(CONFIG.get("network_interval_seconds", 15),), daemon=True, name="NetworkCollector"),
        threading.Thread(target=usb_worker, args=(CONFIG.get("usb_interval_seconds", 5),), daemon=True, name="USBCollector"),
        threading.Thread(target=log_worker, args=(CONFIG.get("log_interval_seconds", 15),), daemon=True, name="LogCollector"),
    ]

    for t in threads:
        t.start()
        print(f"[+] Started collector: {t.name}")

    # Launch Filesystem Watchdog
    handler = ForensicFileEventHandler()
    observer = Observer()
    observer.schedule(handler, str(WATCH_FOLDER), recursive=True)
    observer.start()
    print(f"[+] Watchdog active on '{WATCH_FOLDER}' with SHA-256 integrity verification.")
    print("[*] Forensic Agent running. Press Ctrl+C to terminate cleanly.\n")

    try:
        while not stop_event.is_set():
            time.sleep(1)
    except KeyboardInterrupt:
        print("\n[*] Shutdown signal received. Stopping collectors...")
    finally:
        stop_event.set()
        observer.stop()
        observer.join(timeout=3)
        print("[+] Forensic Agent safely terminated.")


if __name__ == "__main__":
    main()
