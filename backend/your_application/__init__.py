import sys
from pathlib import Path

backend_path = Path(__file__).resolve().parents[1] / "backend"
if str(backend_path) not in sys.path:
    sys.path.insert(0, str(backend_path))

from app.api.main import app

try:
    from a2wsgi import ASGIMiddleware
    _wsgi = ASGIMiddleware(app)
except Exception:
    _wsgi = None

class UniversalApp:
    def __call__(self, *args, **kwargs):
        if len(args) == 2 and _wsgi is not None:
            return _wsgi(*args, **kwargs)
        return app(*args, **kwargs)

wsgi = UniversalApp()
application = wsgi
app = wsgi
