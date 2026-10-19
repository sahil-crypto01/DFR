"""
DFRF - Root Windows Agent Entrypoint
Allows running: python windows_agent.py directly from the project root.
"""
import sys
from pathlib import Path

root_dir = Path(__file__).resolve().parent
backend_dir = root_dir / "backend"

if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

# Execute backend/windows_agent.py in the proper namespace
agent_file = backend_dir / "windows_agent.py"
with open(agent_file, "r", encoding="utf-8") as f:
    code = f.read()

exec(compile(code, str(agent_file), "exec"))
