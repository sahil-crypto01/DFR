from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from bson import ObjectId
from datetime import datetime

from app.database.db import cases

router = APIRouter()


class Case(BaseModel):
    title: str
    description: str
    investigator: str
    priority: str


@router.post("/cases")
def create_case(case: Case):

    document = {

        "title": case.title,

        "description": case.description,

        "investigator": case.investigator,

        "priority": case.priority,

        "status": "Open",

        "created_at": datetime.now()

    }

    result = cases.insert_one(document)

    return {
        "message": "Case Created Successfully",
        "id": str(result.inserted_id)
    }


@router.get("/cases")
def get_cases():

    data = list(cases.find())

    for item in data:
        item["_id"] = str(item["_id"])

    return data


@router.delete("/cases/{case_id}")
def delete_case(case_id: str):
    try:
        obj_id = ObjectId(case_id)
    except Exception:
        raise HTTPException(400, "Invalid case identifier")

    result = cases.delete_one({"_id": obj_id})

    if result.deleted_count == 0:
        raise HTTPException(404, "Case not found")

    return {"message": "Case Deleted"}