
from pathlib import Path
from dotenv import load_dotenv
from passlib.context import CryptContext
from app.database.db import users

load_dotenv(Path(__file__).resolve().parent / ".env", override=True)

pwd_context = CryptContext(
    schemes=["bcrypt"],
    deprecated="auto"
)

username = "Admin"
password = "Admin@12345"

users.update_one(
    {"username": username},
    {
        "$set": {
            "username": username,
            "password": pwd_context.hash(password),
            "role": "Admin"
        }
    },
    upsert=True
)

print("Admin account reset successfully!")
print("Username: Admin")
print("Password: Admin@12345")
