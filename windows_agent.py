"""
DFRF - Root Windows Agent Entrypoint
Allows running: python windows_agent.py directly from the project root.
"""
import sys
import runpy
from pathlib import Path

root_dir = Path(__file__).resolve().parent
backend_dir = root_dir / "backend"

if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

agent_file = backend_dir / "windows_agent.py"
runpy.run_path(str(agent_file), run_name="__main__")
