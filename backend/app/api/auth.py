from datetime import datetime, timedelta

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from jose import jwt
from passlib.context import CryptContext

from app.database.db import users

router = APIRouter()

SECRET_KEY = "your_secret_key_change_this"
ALGORITHM = "HS256"

pwd_context = CryptContext(
    schemes=["bcrypt"],
    deprecated="auto"
)


class UserRegister(BaseModel):
    username: str
    password: str


class UserLogin(BaseModel):
    username: str
    password: str


@router.post("/register")
def register(user: UserRegister):

    try:
        existing = users.find_one({"username": user.username})
    except Exception as e:
        raise HTTPException(
            status_code=503,
            detail="Database connection failed. Ensure MongoDB Atlas Network Access allows connections (0.0.0.0/0)."
        )

    if existing:
        raise HTTPException(
            status_code=400,
            detail="Username already exists"
        )

    hashed = pwd_context.hash(user.password)

    users.insert_one({
        "username": user.username,
        "password": hashed,
        "role": "Admin"
    })

    return {"message": "User created successfully"}


@router.post("/login")
def login(user: UserLogin):

    try:
        db_user = users.find_one(
            {"username": user.username}
        )
    except Exception as e:
        raise HTTPException(
            status_code=503,
            detail="Database connection failed. Ensure MongoDB Atlas Network Access allows connections (0.0.0.0/0)."
        )

    if not db_user:
        raise HTTPException(
            status_code=401,
            detail="Invalid username or password"
        )

    if not pwd_context.verify(
        user.password,
        db_user["password"]
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid username or password"
        )

    payload = {
        "sub": db_user["username"],
        "role": db_user["role"],
        "exp": datetime.utcnow() + timedelta(hours=8),
    }

    token = jwt.encode(
        payload,
        SECRET_KEY,
        algorithm=ALGORITHM,
    )

    return {
        "access_token": token,
        "token_type": "bearer",
        "role": db_user["role"]
    }