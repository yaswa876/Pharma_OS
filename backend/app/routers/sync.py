from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from app.database.connection import SessionLocal
from app.core.security import validate_active_session
from app.services.sync_manager import sync_manager

router = APIRouter(prefix="/sync", tags=["Real-Time Multi-Device Sync"])


@router.websocket("/ws")
async def sync_websocket(websocket: WebSocket, token: str = Query(...)):
    db = SessionLocal()
    try:
        validated = validate_active_session(token, db)
    finally:
        db.close()

    if not validated:
        await websocket.close(code=4001, reason="Unauthorized or expired session")
        return

    user, session = validated
    await sync_manager.connect(user.id, session.id, websocket)
    try:
        await websocket.send_json({
            "event": "connected",
            "payload": {"user_id": user.id, "session_id": session.id},
        })
        while True:
            text = await websocket.receive_text()
            if text == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        sync_manager.disconnect(user.id, websocket)
    except Exception:
        sync_manager.disconnect(user.id, websocket)

