"""
Real-time multi-device WebSocket synchronization manager with durable DB storage.
Every real-time event (saved items, reports, profile changes, search history,
molecule analyses, cohorts, AI chat, session revocation, live data ingestion)
is persisted to `realtime_events` in the database AND broadcast immediately
over WebSockets across Android mobile and desktop web clients.
"""

import asyncio
import json
from typing import Dict, List, Optional, Tuple
from fastapi import WebSocket

from app.database.connection import SessionLocal
from app.models.realtime_event import RealtimeEvent


def _infer_entity_meta(event: str, payload: Optional[dict]) -> Tuple[Optional[str], Optional[str]]:
    data = payload or {}
    if "saved" in event:
        return "saved_item", str(data.get("item_id") or data.get("id") or "") or None
    if "report" in event:
        return "report", str(data.get("report_id") or data.get("id") or "") or None
    if "cohort" in event:
        return "patient_cohort", str(data.get("cohort_id") or "") or None
    if "assistant" in event:
        return "ai_conversation", str(data.get("conversation_id") or "") or None
    if "search_history" in event:
        return "search_history", str(data.get("query") or "") or None
    if "molecule" in event:
        return "molecule_analysis", str(data.get("analysis_id") or "") or None
    if "drug" in event:
        return "drug", str(data.get("drug_id") or "") or None
    if "trial" in event:
        return "clinical_trial", str(data.get("nct_id") or "") or None
    if "session" in event:
        return "user_session", str(data.get("session_id") or "") or None
    if "profile" in event:
        return "user", str(data.get("user_id") or "") or None
    return None, None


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

    def persist_event(
        self,
        user_id: int,
        event: str,
        payload: Optional[dict] = None,
        session_id: Optional[int] = None,
    ) -> Optional[dict]:
        """Durably store a real-time event row in the central database."""
        db = SessionLocal()
        try:
            entity_type, entity_id = _infer_entity_meta(event, payload)
            record = RealtimeEvent(
                user_id=user_id,
                session_id=session_id,
                event_type=event,
                entity_type=entity_type,
                entity_id=entity_id,
                payload_json=json.dumps(payload or {}, default=str),
            )
            db.add(record)
            db.commit()
            db.refresh(record)
            return {
                "event_id": record.id,
                "created_at": record.created_at.isoformat() if record.created_at else None,
            }
        except Exception:
            db.rollback()
            return None
        finally:
            db.close()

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
        message = json.dumps({"event": event, "payload": payload or {}}, default=str)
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
        """Persist event to DB and broadcast to all active WebSocket connections for the user."""
        enriched_payload = dict(payload or {})
        meta = self.persist_event(
            user_id=user_id,
            event=event,
            payload=enriched_payload,
            session_id=target_session_id,
        )
        if meta:
            enriched_payload.setdefault("event_id", meta["event_id"])
            if meta["created_at"]:
                enriched_payload.setdefault("created_at", meta["created_at"])

        try:
            loop = asyncio.get_running_loop()
            loop.create_task(self.broadcast_to_user(user_id, event, enriched_payload, target_session_id))
        except RuntimeError:
            pass


sync_manager = SyncManager()
