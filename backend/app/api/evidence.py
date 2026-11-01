from fastapi import APIRouter, UploadFile, File
from app.database.db import evidence_hashes
import hashlib
import datetime

router = APIRouter()


def calculate_sha256(file_bytes):
    sha256 = hashlib.sha256()
    sha256.update(file_bytes)
    return sha256.hexdigest()


# -----------------------------
# Generate and Save Hash
# -----------------------------
@router.post("/generate-hash")
async def generate_hash(file: UploadFile = File(...)):

    content = await file.read()

    sha256_hash = calculate_sha256(content)

    evidence_hashes.insert_one({
        "filename": file.filename,
        "sha256": sha256_hash,
        "created_at": datetime.datetime.now()
    })

    return {
        "filename": file.filename,
        "sha256": sha256_hash,
        "message": "Hash generated successfully"
    }


# -----------------------------
# Verify Evidence
# -----------------------------
@router.post("/verify-evidence")
async def verify_evidence(file: UploadFile = File(...)):

    content = await file.read()

    current_hash = calculate_sha256(content)

    stored = evidence_hashes.find_one({
        "filename": file.filename
    })

    if stored is None:
        return {
            "status": "Not Found",
            "message": "No stored hash found."
        }

    if stored["sha256"] == current_hash:
        return {
            "status": "Verified",
            "message": "Evidence is Authentic.",
            "sha256": current_hash
        }

    return {
        "status": "Tampered",
        "message": "Evidence has been Modified.",
        "stored_hash": stored["sha256"],
        "current_hash": current_hash
    }


# -----------------------------
# Evidence History
# -----------------------------
@router.get("/evidence-history")
@router.get("/evidence")
def evidence_history():

    history = list(
        evidence_hashes.find().sort("created_at", -1)
    )

    for item in history:

        item["_id"] = str(item["_id"])

        item["created_at"] = item["created_at"].strftime(
            "%d-%m-%Y %H:%M:%S"
        )

    return history