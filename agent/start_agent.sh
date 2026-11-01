#!/usr/bin/env bash
# DFRF - Launching Forensic Monitoring Agent (Linux/macOS)
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "============================================================="
echo "   DFRF - Launching Forensic Monitoring Agent (Linux/macOS)  "
echo "============================================================="

if [ -f "../venv/bin/python" ]; then
    ../venv/bin/python agent.py
elif [ -f "venv/bin/python" ]; then
    venv/bin/python agent.py
elif command -v python3 &>/dev/null; then
    python3 agent.py
else
    python agent.py
fi
