
import os
from pathlib import Path
from dotenv import load_dotenv
from pymongo import MongoClient

BASE_DIR = Path(__file__).resolve().parents[2]
env_path = BASE_DIR / ".env"
if env_path.exists():
    load_dotenv(env_path, override=True)
else:
    load_dotenv()

MONGODB_URI = os.getenv("MONGODB_URI")

if not MONGODB_URI:
    raise ValueError("MONGODB_URI environment variable is missing. Set it in your .env file or hosting environment variables.")

client = MongoClient(
    MONGODB_URI,
    serverSelectionTimeoutMS=10000
)

db = client["digital_forensics"]

file_events = db["file_events"]
system_events = db["system_events"]
network_events = db["network_events"]
usb_events = db["usb_events"]
log_events = db["log_events"]
evidence_hashes = db["evidence_hashes"]
users = db["users"]
process_events = db["process_events"]
cases = db["cases"]
