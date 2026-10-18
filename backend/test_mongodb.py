import os
from pathlib import Path
from dotenv import load_dotenv
from pymongo import MongoClient

# Load .env from the project root
env_path = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=env_path, override=True)

uri = os.getenv("MONGODB_URI")

if not uri:
    print("ERROR: MONGODB_URI not found.")
    print("Expected .env location:", env_path)
    raise SystemExit(1)

client = MongoClient(uri, serverSelectionTimeoutMS=10000)

try:
    client.admin.command("ping")
    print("SUCCESS: Connected to MongoDB Atlas!")
    print("Database:", client["digital_forensics"].name)

except Exception as error:
    print("CONNECTION FAILED:", error)

finally:
    client.close()