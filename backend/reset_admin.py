import sys
from pathlib import Path
from dotenv import load_dotenv

backend_dir = Path(__file__).resolve().parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

load_dotenv(backend_dir / ".env", override=True)

from app.database.db import users
from app.core.security import hash_password

username = "admin"
password = "Admin@12345"

users.update_one(
    {"username": username},
    {
        "$set": {
            "username": username,
            "full_name": "Chief Security Officer",
            "email": "admin@dfrf.local",
            "password": hash_password(password),
            "role": "Admin",
            "status": "Active"
        }
    },
    upsert=True
)

print("[DFRF] Admin account reset successfully!")
print(f"Username : {username}")
print(f"Password : {password}")
print(f"Role     : Admin")
print(f"Status   : Active")
