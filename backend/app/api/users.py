from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from bson import ObjectId
from passlib.context import CryptContext

from app.database.db import users

router = APIRouter()

pwd_context = CryptContext(
    schemes=["bcrypt"],
    deprecated="auto"
)


class UserCreate(BaseModel):
    username: str
    password: str
    role: str
    status: str


class UserUpdate(BaseModel):
    role: str
    status: str


@router.get("/users")
def get_users():
    data = list(users.find({}, {"password": 0}))

    for item in data:
        item["_id"] = str(item["_id"])

    return data


@router.post("/users")
def create_user(user: UserCreate):

    existing = users.find_one({"username": user.username})

    if existing:
        raise HTTPException(
            status_code=400,
            detail="Username already exists"
        )

    hashed = pwd_context.hash(user.password)

    users.insert_one({
        "username": user.username,
        "password": hashed,
        "role": user.role,
        "status": user.status
    })

    return {"message": "User created successfully"}


@router.put("/users/{user_id}")
def update_user(user_id: str, user: UserUpdate):

    users.update_one(
        {"_id": ObjectId(user_id)},
        {
            "$set": {
                "role": user.role,
                "status": user.status
            }
        }
    )

    return {"message": "User updated successfully"}


@router.delete("/users/{user_id}")
def delete_user(user_id: str):

    users.delete_one(
        {"_id": ObjectId(user_id)}
    )

    return {"message": "User deleted successfully"}