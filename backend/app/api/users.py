import logging
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, Depends, Request, status
from pydantic import BaseModel, Field
from bson import ObjectId
from bson.errors import InvalidId

from app.database.db import users
from app.core.security import (
    require_admin,
    hash_password,
    log_audit_event,
)

logger = logging.getLogger("uvicorn.error")

router = APIRouter(tags=["User Management"])

EMAIL_REGEX = r"^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$"


class AdminUserCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)
    username: str = Field(..., min_length=3, max_length=50)
    email: str = Field(..., pattern=EMAIL_REGEX)
    password: str = Field(..., min_length=8, max_length=128)
    role: str = Field("User", pattern="^(Admin|User|Investigator|Analyst)$")
    status: str = Field("Active", pattern="^(Active|Inactive|Suspended)$")


class AdminUserUpdate(BaseModel):
    full_name: str | None = None
    email: str | None = Field(None, pattern=EMAIL_REGEX)
    role: str | None = Field(None, pattern="^(Admin|User|Investigator|Analyst)$")
    status: str | None = Field(None, pattern="^(Active|Inactive|Suspended)$")
    new_password: str | None = Field(None, min_length=8)


@router.get("/users")
def get_users(admin_user: dict = Depends(require_admin)):
    """
    List all registered operators and analysts. Strictly Admin only.
    """
    try:
        user_list = list(users.find({}, {"password": 0}).sort("created_at", -1))
    except Exception as e:
        logger.error(f"Error listing users: {e}")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database failure while querying user directory."
        )

    for item in user_list:
        item["_id"] = str(item["_id"])
        item["id"] = item["_id"]
        # Format dates
        if isinstance(item.get("created_at"), datetime):
            item["created_at"] = item["created_at"].strftime("%Y-%m-%d %H:%M:%S")
        if isinstance(item.get("last_login"), datetime):
            item["last_login"] = item["last_login"].strftime("%Y-%m-%d %H:%M:%S")
        if not item.get("full_name"):
            item["full_name"] = item.get("username", "")

    return user_list


@router.post("/users")
def create_user(
    req: AdminUserCreate,
    admin_user: dict = Depends(require_admin),
    request: Request = None
):
    """
    Admin-provisioned account creation. Allows selecting role and status.
    """
    clean_username = req.username.strip().lower()
    clean_email = req.email.strip().lower()

    if users.find_one({"username": clean_username}):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this username already exists."
        )

    if users.find_one({"email": clean_email}):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email already exists."
        )

    hashed_pw = hash_password(req.password)
    new_doc = {
        "full_name": req.full_name.strip(),
        "username": clean_username,
        "email": clean_email,
        "password": hashed_pw,
        "role": req.role.capitalize(),
        "status": req.status.capitalize(),
        "created_at": datetime.now(timezone.utc),
        "last_login": None,
        "created_by": admin_user.get("username", "admin"),
        "source": "admin_provisioning"
    }

    try:
        res = users.insert_one(new_doc)
        new_id = str(res.inserted_id)
    except Exception as e:
        logger.error(f"Failed to create user: {e}")
        raise HTTPException(status_code=500, detail="Database write failure.")

    client_ip = request.client.host if request and request.client else "unknown"
    log_audit_event(
        action="ADMIN_CREATED_USER",
        performed_by=admin_user.get("username"),
        target=clean_username,
        details={"role": req.role, "status": req.status},
        ip_address=client_ip
    )

    return {
        "message": f"User '{clean_username}' provisioned successfully.",
        "user_id": new_id
    }


@router.put("/users/{user_id}")
def update_user(
    user_id: str,
    req: AdminUserUpdate,
    admin_user: dict = Depends(require_admin),
    request: Request = None
):
    """
    Update operator role, status, or reset credentials. Strictly Admin only.
    Prevents self-demotion or disabling of the only active admin.
    """
    try:
        obj_id = ObjectId(user_id)
    except InvalidId:
        raise HTTPException(status_code=400, detail="Invalid user identifier.")

    target = users.find_one({"_id": obj_id})
    if not target:
        raise HTTPException(status_code=404, detail="User account not found.")

    updates = {}
    if req.full_name is not None:
        updates["full_name"] = req.full_name.strip()
    if req.email is not None:
        clean_email = req.email.strip().lower()
        conflict = users.find_one({"email": clean_email, "_id": {"$ne": obj_id}})
        if conflict:
            raise HTTPException(status_code=400, detail="Email is already in use by another operator.")
        updates["email"] = clean_email

    # Self-protection logic: do not let an admin demote or disable themselves if they are the last admin
    if req.role is not None or req.status is not None:
        is_target_admin = str(target.get("role", "")).lower() == "admin"
        if is_target_admin and (req.role != "Admin" or req.status != "Active"):
            admin_count = users.count_documents({"role": "Admin", "status": "Active"})
            if admin_count <= 1:
                raise HTTPException(
                    status_code=400,
                    detail="Cannot demote or deactivate the last remaining active Administrator."
                )

        if req.role is not None:
            updates["role"] = req.role.capitalize()
        if req.status is not None:
            updates["status"] = req.status.capitalize()

    if req.new_password:
        updates["password"] = hash_password(req.new_password)

    if updates:
        updates["updated_at"] = datetime.now(timezone.utc)
        users.update_one({"_id": obj_id}, {"$set": updates})

    client_ip = request.client.host if request and request.client else "unknown"
    log_audit_event(
        action="ADMIN_UPDATED_USER",
        performed_by=admin_user.get("username"),
        target=target.get("username"),
        details={k: v for k, v in updates.items() if k != "password"},
        ip_address=client_ip
    )

    return {"message": f"User '{target.get('username')}' updated successfully."}


@router.delete("/users/{user_id}")
def delete_user(
    user_id: str,
    admin_user: dict = Depends(require_admin),
    request: Request = None
):
    """
    Delete an operator account. Strictly Admin only.
    Prevents deletion of self or the last remaining Administrator.
    """
    try:
        obj_id = ObjectId(user_id)
    except InvalidId:
        raise HTTPException(status_code=400, detail="Invalid user identifier.")

    target = users.find_one({"_id": obj_id})
    if not target:
        raise HTTPException(status_code=404, detail="User account not found.")

    target_uname = target.get("username", "")
    current_uname = admin_user.get("username", "")

    # Prevent deleting own account
    if target_uname == current_uname:
        raise HTTPException(
            status_code=400,
            detail="You cannot delete your own Administrator account."
        )

    # Prevent deleting last administrator
    if str(target.get("role", "")).lower() == "admin":
        admin_count = users.count_documents({"role": "Admin"})
        if admin_count <= 1:
            raise HTTPException(
                status_code=400,
                detail="Cannot delete the sole Administrator of the system."
            )

    users.delete_one({"_id": obj_id})

    client_ip = request.client.host if request and request.client else "unknown"
    log_audit_event(
        action="ADMIN_DELETED_USER",
        performed_by=current_uname,
        target=target_uname,
        details={"deleted_id": user_id},
        ip_address=client_ip
    )

    return {"message": f"User account '{target_uname}' has been deleted."}
