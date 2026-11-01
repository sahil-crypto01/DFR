@echo off
title DFRF - Forensic Monitoring Agent
cd /d "%~dp0"
echo =============================================================
echo   DFRF - Launching Forensic Monitoring Agent (Windows)
echo =============================================================

if exist "..\venv\Scripts\python.exe" (
    ..\venv\Scripts\python.exe agent.py
) else if exist "venv\Scripts\python.exe" (
    venv\Scripts\python.exe agent.py
) else (
    python agent.py
)

pause
