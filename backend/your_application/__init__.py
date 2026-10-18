import sys
from pathlib import Path

# Add backend directory to sys.path
backend_path = Path(__file__).resolve().parents[1] / "backend"
if str(backend_path) not in sys.path:
    sys.path.insert(0, str(backend_path))

from app.api.main import app

try:
    from a2wsgi import ASGIMiddleware
    wsgi = ASGIMiddleware(app)
except Exception:
    wsgi = app

application = wsgi
