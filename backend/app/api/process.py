from fastapi import APIRouter
from app.database.db import process_events

router = APIRouter()

@router.get("/process-events")
def get_process_events():

    data = list(process_events.find({}, {"_id": 0}))

    return data