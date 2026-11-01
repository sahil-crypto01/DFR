# DFRF Unified Forensic Monitoring Agent

Cross-platform, low-overhead Digital Forensic Readiness Framework (DFRF) host collection agent.

Collects real host events and streams them securely to the DFRF FastAPI backend:
1. **Filesystem Watchdog**: Real-time file mutation monitoring with cryptographic SHA-256 integrity hashing.
2. **Process Telemetry**: Live process creation, resource consumption, and command lines via `psutil`.
3. **Host Resource Metrics**: CPU, RAM, Disk, Boot Time, and Uptime.
4. **Network Sockets**: Active local and remote TCP/UDP connection tracking.
5. **USB & Removable Media**: Real-time detection of external drives and volume identifiers.
6. **System Event Logs**: Windows Application/System event logs and Linux Syslog records.
7. **Heartbeat & Session Tracking**: Continual agent health pings and dynamic forensic session binding.

---

## 1. Prerequisites

- Python 3.9+
- Python packages: `psutil` and `watchdog`

---

## 2. Configuration (`config.json`)

The agent is configured through `config.json` (or environment variables):

```json
{
  "api_url": "https://dfrf-2rk5.onrender.com",
  "agent_token": "m_nRuFLCfYqOQffN9ZcqdN9GGJ9B4K87KZ10x463pKQ",
  "monitored_folder": "C:\\Users\\sahil\\Desktop\\forensic_test",
  "heartbeat_interval_seconds": 15,
  "system_interval_seconds": 15,
  "process_interval_seconds": 10,
  "network_interval_seconds": 15,
  "usb_interval_seconds": 5,
  "log_interval_seconds": 15
}
```

### Environment Variable Overrides
- `MONITOR_API_URL`: Overrides `api_url`
- `MONITOR_AGENT_TOKEN`: Overrides `agent_token`
- `MONITOR_FOLDER`: Overrides `monitored_folder`

---

## 3. Quick Start

### Windows
1. Install dependencies:
   ```cmd
   pip install -r requirements.txt
   ```
2. Double-click `start_agent.bat` or run:
   ```cmd
   python agent.py
   ```

### Linux
1. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
2. Make script executable and run:
   ```bash
   chmod +x start_agent.sh
   ./start_agent.sh
   ```
   Or run directly:
   ```bash
   python3 agent.py
   ```

---

## 4. Forensic Sessions

When an investigator starts an active session via the DFRF Dashboard (`DFR-SESS-<id>`), the backend automatically tags all incoming agent telemetry with that session identifier. If no active session exists, events are recorded in continuous baseline capture mode.
