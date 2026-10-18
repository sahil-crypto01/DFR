
from app.database.db import users
from passlib.context import CryptContext

pwd_context = CryptContext(
    schemes=["bcrypt"],
    deprecated="auto"
)

USERNAME = "admin"
PASSWORD = "Admin@12345"

existing_user = users.find_one({"username": USERNAME})

if existing_user:
    print("Admin account already exists.")
    print("No password was changed.")
else:
    users.insert_one({
        "username": USERNAME,
        "password": pwd_context.hash(PASSWORD),
        "role": "Admin"
    })

    print("Default admin account created successfully!")
    print("Username: admin")
    print("Password: Admin@12345")
