import os

# Render Free Tier Memory Optimization:
# Gunicorn defaults to (2 * CPU) + 1 workers. On multi-core hosts this spawns
# 8-16 workers, exceeding Render's 512MB RAM limit and triggering SIGKILL.
# We limit to 1 worker + 2 threads to stay safely under 100MB RAM.

port = os.getenv("PORT", "8000")
bind = f"0.0.0.0:{port}"

workers = 1
threads = 2
timeout = 120
keepalive = 5
max_requests = 1000
max_requests_jitter = 50
preload_app = False
