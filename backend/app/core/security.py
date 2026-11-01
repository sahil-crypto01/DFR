import os
import uuid
import logging
from datetime import datetime, timedelta, timezone
from fastapi import Depends, HTTPException, status, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import jwt, JWTError
from passlib.context import CryptContext
from bson import ObjectId

from app.database.db import users, token_blacklist, audit_logs

logger = logging.getLogger("uvicorn.error")

# Configuration
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY") or os.getenv("SECRET_KEY") or "dfrf_soc_secure_production_secret_key_2026_change_in_env"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "480"))  # 8 hours

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security_scheme = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    """Hash password using bcrypt"""
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify password against bcrypt hash"""
    try:
        return pwd_context.verify(plain_password, hashed_password)
    except Exception:
        return False


def create_access_token(data: dict, expires_delta: timedelta = None) -> str:
    """Generate signed JWT with custom claims"""
    to_encode = data.copy()
    now = datetime.now(timezone.utc)
    if expires_delta:
        expire = now + expires_delta
    else:
        expire = now + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)

    to_encode.update({
        "exp": expire,
        "iat": now,
        "jti": str(uuid.uuid4())
    })

    return jwt.encode(to_encode, JWT_SECRET_KEY, algorithm=ALGORITHM)


def is_token_revoked(token: str) -> bool:
    """Check if token exists in token_blacklist"""
    try:
        revoked = token_blacklist.find_one({"token": token})
        return revoked is not None
    except Exception as e:
        logger.warning(f"Error checking token blacklist: {e}")
        return False


def revoke_token(token: str, expires_at: datetime = None):
    """Add token to blacklist collection with TTL expiry"""
    try:
        if not expires_at:
            expires_at = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
        elif expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)

        token_blacklist.update_one(
            {"token": token},
            {"$set": {"token": token, "revoked_at": datetime.now(timezone.utc), "expires_at": expires_at}},
            upsert=True
        )
    except Exception as e:
        logger.error(f"Failed to blacklist token: {e}")


def decode_access_token(token: str) -> dict:
    """Decode and validate JWT token"""
    if is_token_revoked(token):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has been terminated. Please log in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired. Please log in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        )


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security_scheme)
) -> dict:
    """FastAPI dependency to extract and authenticate current user"""
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please provide a valid Bearer token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = credentials.credentials
    payload = decode_access_token(token)

    username = payload.get("sub")
    if not username:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token claims.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        user_doc = users.find_one({"username": username})
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database unavailable while verifying user credentials."
        )

    if not user_doc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account associated with this token no longer exists.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Check account status
    user_status = str(user_doc.get("status", "Active")).strip().capitalize()
    if user_status in ["Inactive", "Suspended", "Disabled"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is currently suspended or disabled. Contact SOC Administrator."
        )

    # Clean object ID
    user_doc["id"] = str(user_doc["_id"])
    user_doc["_token"] = token
    return user_doc


async def require_admin(current_user: dict = Depends(get_current_user)) -> dict:
    """Enforce Administrator role authorization on protected endpoints"""
    role = str(current_user.get("role", "")).strip().lower()
    if role not in ["admin", "administrator"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Administrator privileges are required to perform this action."
        )
    return current_user


async def require_active_user(current_user: dict = Depends(get_current_user)) -> dict:
    """Ensure user is authenticated and active"""
    return current_user


def log_audit_event(
    action: str,
    performed_by: str,
    target: str = None,
    details: dict = None,
    ip_address: str = None
):
    """Record administrative or security audit events into MongoDB audit_logs"""
    try:
        record = {
            "action": action,
            "performed_by": performed_by,
            "target": target or "system",
            "details": details or {},
            "ip_address": ip_address or "unknown",
            "timestamp": datetime.now(timezone.utc),
            "category": "Authentication / Access Control"
        }
        audit_logs.insert_one(record)
    except Exception as e:
        logger.warning(f"Could not persist audit log: {e}")
