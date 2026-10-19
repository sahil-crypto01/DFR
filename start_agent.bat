@echo off
title DFRF - Live Forensic Monitoring Agent
cd /d "%~dp0"
echo =============================================================
echo   Starting Digital Forensic Readiness Monitoring Agent...
echo =============================================================

if exist "venv\Scripts\python.exe" (
    venv\Scripts\python.exe windows_agent.py
) else if exist "backend\venv\Scripts\python.exe" (
    backend\venv\Scripts\python.exe windows_agent.py
) else (
    python windows_agent.py
)

pause
