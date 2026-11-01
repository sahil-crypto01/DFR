from fastapi import APIRouter, WebSocket, WebSocketDisconnect

router = APIRouter()

clients = []

@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    clients.append(websocket)

    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        clients.remove(websocket)


async def broadcast(data):
    disconnected = []

    for client in clients:
        try:
            await client.send_json(data)
        except:
            disconnected.append(client)

    for client in disconnected:
        if client in clients:
            clients.remove(client)