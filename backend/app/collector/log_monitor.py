import time
import os
import platform
import logging
from datetime import datetime, timezone
from pathlib import Path

from app.database.db import log_events

logger = logging.getLogger("uvicorn.error")

# Track file offset to avoid duplicate records
_last_file_position = 0
_seen_hashes = set()


def classify_log_severity(message: str) -> str:
    lower = message.lower()
    if any(k in lower for k in ["fatal", "critical", "panic", "emergency"]):
        return "Critical"
    if any(k in lower for k in ["failed", "failure", "error", "denied", "unauthorized", "invalid password"]):
        return "High"
    if any(k in lower for k in ["warn", "warning", "suspicious", "timeout", "retry"]):
        return "Medium"
    return "Low"


def read_system_logs():
    """
    Cross-platform system log collector.
    On Windows: monitors application/security log file or fallback event stream.
    On Linux: monitors /var/log/auth.log or /var/log/syslog.
    """
    global _last_file_position, _seen_hashes
    collected_entries = []
    now = datetime.now(timezone.utc)

    # 1. Linux log sources
    linux_paths = ["/var/log/auth.log", "/var/log/syslog", "/var/log/messages"]
    log_file_path = None

    if platform.system() != "Windows":
        for p in linux_paths:
            if os.path.exists(p) and os.access(p, os.R_OK):
                log_file_path = p
                break
    else:
        # Windows: check for local app logs or diagnostic logs
        local_log = Path(__file__).resolve().parents[2] / "logs" / "dfrf_system.log"
        if local_log.exists():
            log_file_path = str(local_log)

    if log_file_path and os.path.exists(log_file_path):
        try:
            with open(log_file_path, "r", encoding="utf-8", errors="replace") as f:
                # Seek to last known position
                if _last_file_position > 0:
                    f.seek(_last_file_position)
                else:
                    # On first read, read only last 2048 bytes to prevent huge dump
                    f.seek(0, os.SEEK_END)
                    pos = max(0, f.tell() - 4096)
                    f.seek(pos)

                lines = f.readlines()
                _last_file_position = f.tell()

                for line in lines:
                    cleaned = line.strip()
                    if not cleaned or cleaned in _seen_hashes:
                        continue
                    _seen_hashes.add(cleaned)
                    if len(_seen_hashes) > 2000:
                        _seen_hashes.clear()

                    sev = classify_log_severity(cleaned)
                    collected_entries.append({
                        "log": cleaned,
                        "message": cleaned,
                        "source": os.path.basename(log_file_path),
                        "level": sev.upper(),
                        "severity": sev,
                        "timestamp": now
                    })
        except Exception as e:
            logger.warning(f"Could not read log file {log_file_path}: {e}")

    # Fallback / Windows synthetic host log event if no file present
    if not collected_entries:
        # Periodic diagnostic health audit log
        entry_msg = f"Host health check performed on {platform.node()} (OS: {platform.system()} {platform.release()})"
        if entry_msg not in _seen_hashes:
            _seen_hashes.add(entry_msg)
            collected_entries.append({
                "log": entry_msg,
                "message": entry_msg,
                "source": "HostDiagnostic",
                "level": "INFO",
                "severity": "Low",
                "timestamp": now
            })

    return collected_entries


def collect_logs(verbose=False):
    entries = read_system_logs()
    for doc in entries:
        try:
            log_events.insert_one(doc)
            if verbose:
                print(f"[LOG] {doc['level']}: {doc['message'][:80]}")
        except Exception as e:
            if verbose:
                print(f"[LOG MONITOR ERROR] {e}")
    return entries


if __name__ == "__main__":
    while True:
        collect_logs(verbose=True)
        time.sleep(30)
