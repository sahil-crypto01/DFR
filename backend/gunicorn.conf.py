import os

port = os.getenv("PORT", "8000")
bind = f"0.0.0.0:{port}"

workers = 1
threads = 4
timeout = 300
graceful_timeout = 60
keepalive = 5
max_requests = 1000
max_requests_jitter = 50
preload_app = False

# Render shared memory filesystem for heartbeats to eliminate false SIGKILL timeouts
if os.path.exists("/dev/shm"):
    worker_tmp_dir = "/dev/shm"
