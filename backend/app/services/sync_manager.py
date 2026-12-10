"""
Real-time multi-device WebSocket synchronization manager.
Tracks active WebSocket connections per user_id and session_id so updates
(saved items, reports, profile changes, search history, session revocation)
propagate immediately across Android mobile and desktop web clients.
"""

import asyncio
import json
from typing import Dict, List, Optional, Tuple
from fastapi import WebSocket


class SyncManager:
    def __init__(self) -> None:
        # user_id -> list of (session_id, WebSocket)
        self._connections: Dict[int, List[Tuple[int, WebSocket]]] = {}

    async def connect(self, user_id: int, session_id: int, websocket: WebSocket) -> None:
        await websocket.accept()
        self._connections.setdefault(user_id, []).append((session_id, websocket))

    def disconnect(self, user_id: int, websocket: WebSocket) -> None:
        conns = self._connections.get(user_id, [])
        self._connections[user_id] = [(sid, ws) for sid, ws in conns if ws is not websocket]
        if not self._connections[user_id]:
            self._connections.pop(user_id, None)

    async def broadcast_to_user(
        self,
        user_id: int,
        event: str,
        payload: Optional[dict] = None,
        target_session_id: Optional[int] = None,
    ) -> None:
        conns = list(self._connections.get(user_id, []))
        if not conns:
            return
        message = json.dumps({"event": event, "payload": payload or {}})
        stale: List[WebSocket] = []
        for sid, ws in conns:
            if target_session_id is not None and sid != target_session_id:
                continue
            try:
                await ws.send_text(message)
            except Exception:
                stale.append(ws)
        for ws in stale:
            self.disconnect(user_id, ws)

    def notify_user_sync(
        self,
        user_id: int,
        event: str,
        payload: Optional[dict] = None,
        target_session_id: Optional[int] = None,
    ) -> None:
        """Fire-and-forget broadcast safe to call from sync FastAPI route handlers."""
        try:
            loop = asyncio.get_running_loop()
            loop.create_task(self.broadcast_to_user(user_id, event, payload, target_session_id))
        except RuntimeError:
            pass


sync_manager = SyncManager()

