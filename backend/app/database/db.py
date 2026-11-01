import os
import logging
from pathlib import Path
from dotenv import load_dotenv
from pymongo import MongoClient, ASCENDING, DESCENDING

logger = logging.getLogger("uvicorn.error")

BASE_DIR = Path(__file__).resolve().parents[2]
env_path = BASE_DIR / ".env"
if env_path.exists():
    load_dotenv(env_path, override=True)
else:
    load_dotenv()

MONGODB_URI = os.getenv("MONGODB_URI")

client = None
db = None

if MONGODB_URI:
    try:
        import certifi
        ca_file = certifi.where()
    except ImportError:
        ca_file = None

    client_kwargs = {
        "serverSelectionTimeoutMS": 5000,
        "connectTimeoutMS": 5000,
        "socketTimeoutMS": 5000,
    }
    if ca_file:
        client_kwargs["tlsCAFile"] = ca_file
    else:
        client_kwargs["tlsAllowInvalidCertificates"] = True

    try:
        client = MongoClient(MONGODB_URI, **client_kwargs)
        db = client["digital_forensics"]
    except Exception as e:
        logger.error(f"Failed to initialize MongoClient: {e}")
        db = None
else:
    logger.warning("MONGODB_URI is not set. Database endpoints will return 503 until configured.")


class SafeCollection:
    """Safe fallback collection that raises informative runtime error if DB is not connected"""
    def __init__(self, name: str):
        self._name = name

    def _get_target(self):
        if db is not None:
            return db[self._name]
        raise RuntimeError(
            f"MongoDB is not connected for collection '{self._name}'. Please configure MONGODB_URI."
        )

    def __getattr__(self, item):
        target = self._get_target()
        return getattr(target, item)

    def find(self, *args, **kwargs):
        return self._get_target().find(*args, **kwargs)

    def find_one(self, *args, **kwargs):
        return self._get_target().find_one(*args, **kwargs)

    def insert_one(self, *args, **kwargs):
        return self._get_target().insert_one(*args, **kwargs)

    def insert_many(self, *args, **kwargs):
        return self._get_target().insert_many(*args, **kwargs)

    def count_documents(self, *args, **kwargs):
        return self._get_target().count_documents(*args, **kwargs)

    def update_one(self, *args, **kwargs):
        return self._get_target().update_one(*args, **kwargs)

    def update_many(self, *args, **kwargs):
        return self._get_target().update_many(*args, **kwargs)

    def delete_one(self, *args, **kwargs):
        return self._get_target().delete_one(*args, **kwargs)

    def delete_many(self, *args, **kwargs):
        return self._get_target().delete_many(*args, **kwargs)

    def create_index(self, *args, **kwargs):
        try:
            return self._get_target().create_index(*args, **kwargs)
        except Exception as e:
            logger.warning(f"Failed to create index on {self._name}: {e}")
            return None


file_events = db["file_events"] if db is not None else SafeCollection("file_events")
system_events = db["system_events"] if db is not None else SafeCollection("system_events")
network_events = db["network_events"] if db is not None else SafeCollection("network_events")
usb_events = db["usb_events"] if db is not None else SafeCollection("usb_events")
log_events = db["log_events"] if db is not None else SafeCollection("log_events")
evidence_hashes = db["evidence_hashes"] if db is not None else SafeCollection("evidence_hashes")
users = db["users"] if db is not None else SafeCollection("users")
process_events = db["process_events"] if db is not None else SafeCollection("process_events")
cases = db["cases"] if db is not None else SafeCollection("cases")
audit_logs = db["audit_logs"] if db is not None else SafeCollection("audit_logs")
token_blacklist = db["token_blacklist"] if db is not None else SafeCollection("token_blacklist")
agent_heartbeats = db["agent_heartbeats"] if db is not None else SafeCollection("agent_heartbeats")
monitoring_sessions = db["monitoring_sessions"] if db is not None else SafeCollection("monitoring_sessions")


def init_db_indexes():
    """Create essential indexes without dropping existing data"""
    if db is None:
        return

    try:
        # Users indexes
        users.create_index("username", unique=True)
        users.create_index("email", unique=True, sparse=True)

        # Token blacklist TTL index (tokens expire automatically)
        token_blacklist.create_index("token", unique=True)
        token_blacklist.create_index("expires_at", expireAfterSeconds=0)

        # Monitoring sessions indexes
        monitoring_sessions.create_index("session_id", unique=True)
        monitoring_sessions.create_index([("start_time", DESCENDING)])

        # Event collections timestamp indexes
        for col in [file_events, process_events, system_events, network_events, usb_events, log_events, audit_logs]:
            col.create_index([("timestamp", DESCENDING)])

        # Agent heartbeats index
        agent_heartbeats.create_index("agent_id", unique=True)
        logger.info("MongoDB database indexes successfully initialized.")
    except Exception as e:
        logger.warning(f"Non-critical index creation notice: {e}")
