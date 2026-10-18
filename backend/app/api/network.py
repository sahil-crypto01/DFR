from fastapi import APIRouter
from app.database.db import network_events

router = APIRouter()

@router.get("/network-events")
def get_network_events():
    data = list(
        network_events.find(
            {},
            {"_id": 0}
        )
    )
    return data