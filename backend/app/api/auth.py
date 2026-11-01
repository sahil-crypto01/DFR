import re
import logging
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, Depends, Request, status
from pydantic import BaseModel, Field

from app.database.db import users
from app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
    revoke_token,
    get_current_user,
    log_audit_event,
)

logger = logging.getLogger("uvicorn.error")

router = APIRouter(tags=["Authentication"])


EMAIL_REGEX = r"^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$"


class UserRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)
    username: str = Field(..., min_length=3, max_length=50)
    email: str = Field(..., pattern=EMAIL_REGEX)
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)


class UserLoginRequest(BaseModel):
    username: str = Field(..., min_length=1)  # Accepts username or email
    password: str = Field(..., min_length=1)


@router.post("/register")
def register(req: UserRegisterRequest, request: Request):
    """
    Public Registration Endpoint.
    IMPORTANT: Every public registration strictly creates a normal 'User'.
    Never assigns Administrator privileges.
    """
    # 1. Validation: password match
    if req.password != req.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password and confirmation password do not match."
        )

    # 2. Validation: password complexity (min 8 chars, at least one letter and one number)
    if not re.search(r"[A-Za-z]", req.password) or not re.search(r"\d", req.password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must contain at least one letter and one number."
        )

    clean_username = req.username.strip().lower()
    clean_email = req.email.strip().lower()
    clean_name = req.full_name.strip()

    # 3. Validation: Unique username
    try:
        existing_username = users.find_one({"username": {"$regex": f"^{re.escape(clean_username)}$", "$options": "i"}})
    except Exception as e:
        logger.error(f"Database error during registration check: {e}")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection failed. Please ensure MongoDB Atlas is reachable."
        )

    if existing_username:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this username already exists."
        )

    # 4. Validation: Unique email
    existing_email = users.find_one({"email": {"$regex": f"^{re.escape(clean_email)}$", "$options": "i"}})
    if existing_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email address already exists."
        )

    # 5. Create new user record (Role is strictly 'User')
    hashed = hash_password(req.password)
    new_user = {
        "full_name": clean_name,
        "username": clean_username,
        "email": clean_email,
        "password": hashed,
        "role": "User",  # Strictly 'User' for public registrations
        "status": "Active",
        "created_at": datetime.now(timezone.utc),
        "last_login": None,
        "source": "public_registration"
    }

    try:
        result = users.insert_one(new_user)
        user_id = str(result.inserted_id)
    except Exception as e:
        logger.error(f"Failed to insert user: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to register user record into database."
        )

    client_ip = request.client.host if request.client else "unknown"
    log_audit_event(
        action="USER_REGISTERED",
        performed_by=clean_username,
        target=clean_username,
        details={"email": clean_email, "role": "User"},
        ip_address=client_ip
    )

    return {
        "message": "Account registered successfully. You may now log in.",
        "user_id": user_id,
        "username": clean_username,
        "role": "User"
    }


@router.post("/login")
def login(req: UserLoginRequest, request: Request):
    """
    Authenticate user via username or email, verify status and bcrypt hash,
    and issue a signed JWT session token.
    """
    ident = req.username.strip()

    try:
        # Match either username or email (case-insensitive)
        db_user = users.find_one({
            "$or": [
                {"username": {"$regex": f"^{re.escape(ident)}$", "$options": "i"}},
                {"email": {"$regex": f"^{re.escape(ident)}$", "$options": "i"}},
            ]
        })
    except Exception as e:
        logger.error(f"Database error during login: {e}")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection failed. Ensure MongoDB Atlas is online."
        )

    if not db_user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username/email or password."
        )

    if not verify_password(req.password, db_user.get("password", "")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username/email or password."
        )

    # Check whether the account is disabled or suspended
    account_status = str(db_user.get("status", "Active")).strip().capitalize()
    if account_status in ["Inactive", "Suspended", "Disabled"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is suspended or deactivated. Please contact your SOC administrator."
        )

    # Update last login time
    now_utc = datetime.now(timezone.utc)
    try:
        users.update_one({"_id": db_user["_id"]}, {"$set": {"last_login": now_utc}})
    except Exception:
        pass

    user_role = str(db_user.get("role", "User")).strip().capitalize()
    username = db_user.get("username", ident)
    user_id = str(db_user["_id"])
    full_name = db_user.get("full_name") or username
    email = db_user.get("email") or ""

    # Generate token
    token = create_access_token({
        "sub": username,
        "user_id": user_id,
        "role": user_role,
        "name": full_name,
        "email": email
    })

    client_ip = request.client.host if request.client else "unknown"
    log_audit_event(
        action="USER_LOGIN_SUCCESS",
        performed_by=username,
        target=username,
        details={"role": user_role, "ip": client_ip},
        ip_address=client_ip
    )

    return {
        "access_token": token,
        "token_type": "bearer",
        "role": user_role,
        "username": username,
        "user": {
            "id": user_id,
            "username": username,
            "full_name": full_name,
            "email": email,
            "role": user_role,
            "status": account_status
        }
    }


@router.post("/logout")
def logout(current_user: dict = Depends(get_current_user), request: Request = None):
    """
    Secure Logout: Invalidate the current session token via the token blacklist.
    """
    token = current_user.get("_token")
    if token:
        revoke_token(token)

    username = current_user.get("username", "unknown")
    client_ip = request.client.host if request and request.client else "unknown"

    log_audit_event(
        action="USER_LOGOUT",
        performed_by=username,
        target=username,
        details={"reason": "explicit_logout"},
        ip_address=client_ip
    )

    return {"message": "Session terminated successfully. Token has been revoked."}


@router.get("/me")
def get_profile(current_user: dict = Depends(get_current_user)):
    """
    Get authenticated user profile details.
    """
    created_at = current_user.get("created_at")
    if isinstance(created_at, datetime):
        created_at = created_at.isoformat()

    last_login = current_user.get("last_login")
    if isinstance(last_login, datetime):
        last_login = last_login.isoformat()

    return {
        "id": current_user.get("id"),
        "username": current_user.get("username"),
        "full_name": current_user.get("full_name") or current_user.get("username"),
        "email": current_user.get("email") or "",
        "role": str(current_user.get("role", "User")).capitalize(),
        "status": str(current_user.get("status", "Active")).capitalize(),
        "created_at": created_at,
        "last_login": last_login,
    }
