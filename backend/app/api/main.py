import os
import sys
from pathlib import Path

# Ensure backend root directory is in sys.path
backend_dir = Path(__file__).resolve().parents[2]
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from datetime import datetime
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database.db import (
    file_events,
    system_events,
    usb_events,
    log_events,
)
from app.core.bootstrap import bootstrap_system

from app.api.dashboard import router as dashboard_router
from app.api.recent_activity import router as recent_router
from app.api.alerts import router as alerts_router
from app.api.search import router as search_router
from app.api.report import router as report_router
from app.api.evidence import router as evidence_router
from app.api.auth import router as auth_router
from app.api.websocket import router as websocket_router
from app.api.users import router as users_router
from app.api.process import router as process_router
from app.api.network import router as network_router
from app.api.case_management import router as case_router
from app.api.agent import router as agent_router
from app.api.sessions import router as sessions_router

app = FastAPI(
    title="Digital Forensic Readiness Framework API",
    description="DFRF Forensic Readiness & Investigation Workstation Backend",
    version="2.1.0"
)

# Run bootstrap on startup
@app.on_event("startup")
def on_startup():
    bootstrap_system()

# Configure CORS
allowed_origins_env = os.getenv("ALLOWED_ORIGINS", "").strip()
if allowed_origins_env == "*":
    allow_origins = []
    allow_origin_regex = r".*"
elif allowed_origins_env:
    allow_origins = [o.strip() for o in allowed_origins_env.split(",") if o.strip()]
    allow_origin_regex = r"https?://.*\.vercel\.app"
else:
    allow_origins = [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:3000",
        "https://dfr-vert.vercel.app",
    ]
    allow_origin_regex = r"https?://.*\.vercel\.app"

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_origin_regex=allow_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register Routers
app.include_router(dashboard_router)
app.include_router(recent_router)
app.include_router(alerts_router)
app.include_router(search_router)
app.include_router(report_router)
app.include_router(evidence_router)
app.include_router(auth_router)
app.include_router(users_router)
app.include_router(websocket_router)
app.include_router(process_router)
app.include_router(network_router)
app.include_router(case_router)
app.include_router(agent_router)
app.include_router(sessions_router)


@app.get("/")
def home():
    return {
        "framework": "Digital Forensic Readiness Framework (DFRF)",
        "status": "ONLINE",
        "version": "2.0.0",
        "message": "DFRF SOC Backend API is Operational"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "dfrf-backend",
        "timestamp": datetime.utcnow().isoformat()
    }


def serialize_doc(doc):
    if not doc:
        return doc
    doc["_id"] = str(doc["_id"])
    for k, v in list(doc.items()):
        if isinstance(v, datetime):
            doc[k] = v.isoformat()
    return doc


@app.get("/file-events")
def get_file_events(limit: int = 100):
    try:
        data = list(file_events.find().sort([("timestamp", -1), ("_id", -1)]).limit(limit))
    except Exception:
        return []

    for item in data:
        serialize_doc(item)
        if "event" not in item:
            item["event"] = item.get("event_type", "UNKNOWN")
        if "path" not in item:
            item["path"] = item.get("file_path") or item.get("destination_path") or ""

    return data


@app.get("/system-events")
def get_system_events(limit: int = 100):
    try:
        data = list(system_events.find().sort([("timestamp", -1), ("_id", -1)]).limit(limit))
        for item in data:
            serialize_doc(item)
            if "user" not in item:
                item["user"] = item.get("username") or "System"
            if "os" not in item:
                item["os"] = item.get("operating_system") or "Windows"
        return data
    except Exception:
        return []


@app.get("/usb-events")
def get_usb_events(limit: int = 100):
    try:
        data = list(usb_events.find().sort([("timestamp", -1), ("_id", -1)]).limit(limit))
        for item in data:
            serialize_doc(item)
            if "file_system" not in item:
                item["file_system"] = item.get("filesystem") or "NTFS"
            if "mount_point" not in item:
                item["mount_point"] = item.get("mountpoint") or ""
        return data
    except Exception:
        return []


@app.get("/log-events")
def get_log_events(limit: int = 100):
    try:
        data = list(log_events.find().sort([("timestamp", -1), ("_id", -1)]).limit(limit))
        for item in data:
            serialize_doc(item)
        return data
    except Exception:
        return []


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", 8000))
    uvicorn.run("app.api.main:app", host="0.0.0.0", port=port, reload=True)
