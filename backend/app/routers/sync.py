import json
from datetime import datetime, timezone
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database.connection import SessionLocal, get_db, engine
from app.core.security import validate_active_session, get_current_user
from app.models.user import User
from app.models.session import UserSession
from app.models.realtime_event import RealtimeEvent
from app.models.drug import Drug
from app.models.clinical_trial import ClinicalTrial
from app.models.biomarker import Biomarker
from app.models.regulatory import RegulatoryRecord
from app.models.saved_item import SavedItem
from app.models.report import Report
from app.models.search_history import SearchHistory
from app.models.conversation import AIConversation, AIMessage
from app.models.stratification import PatientCohort
from app.models.molecule_analysis import MoleculeAnalysis
from app.services.sync_manager import sync_manager

router = APIRouter(prefix="/sync", tags=["Real-Time Multi-Device Sync"])


class RealtimeEventResponse(BaseModel):
    id: int
    event_type: str
    entity_type: Optional[str] = None
    entity_id: Optional[str] = None
    payload: Dict[str, Any] = {}
    created_at: Optional[datetime] = None


class RealtimeEventCreate(BaseModel):
    event_type: str
    payload: Dict[str, Any] = {}


def _touch_session(session_id: int) -> None:
    db = SessionLocal()
    try:
        sess = db.query(UserSession).filter(UserSession.id == session_id).first()
        if sess:
            now = datetime.now(timezone.utc)
            if sess.last_active_at and sess.last_active_at.tzinfo is None:
                now = now.replace(tzinfo=None)
            sess.last_active_at = now
            db.commit()
    except Exception:
        db.rollback()
    finally:
        db.close()


@router.get("/events", response_model=List[RealtimeEventResponse])
def list_realtime_events(
    since_id: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retrieve persisted real-time sync events for the authenticated user."""
    query = db.query(RealtimeEvent).filter(RealtimeEvent.user_id == current_user.id)
    if since_id > 0:
        query = query.filter(RealtimeEvent.id > since_id)
    rows = query.order_by(RealtimeEvent.id.desc()).limit(limit).all()
    results: List[RealtimeEventResponse] = []
    for r in rows:
        try:
            payload = json.loads(r.payload_json) if r.payload_json else {}
        except Exception:
            payload = {}
        results.append(
            RealtimeEventResponse(
                id=r.id,
                event_type=r.event_type,
                entity_type=r.entity_type,
                entity_id=r.entity_id,
                payload=payload,
                created_at=r.created_at,
            )
        )
    return results


@router.post("/events", response_model=RealtimeEventResponse)
def publish_realtime_event(
    req: RealtimeEventCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Persist a custom real-time client event to the DB and broadcast to all user devices."""
    sync_manager.notify_user_sync(current_user.id, req.event_type, req.payload)
    latest = (
        db.query(RealtimeEvent)
        .filter(RealtimeEvent.user_id == current_user.id)
        .order_by(RealtimeEvent.id.desc())
        .first()
    )
    payload = req.payload
    if latest and latest.payload_json:
        try:
            payload = json.loads(latest.payload_json)
        except Exception:
            pass
    return RealtimeEventResponse(
        id=latest.id if latest else 0,
        event_type=latest.event_type if latest else req.event_type,
        entity_type=latest.entity_type if latest else None,
        entity_id=latest.entity_id if latest else None,
        payload=payload,
        created_at=latest.created_at if latest else None,
    )


@router.get("/status")
def get_realtime_database_status(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Verify live database persistence across all PharmaOS tables."""
    latest_event = (
        db.query(RealtimeEvent)
        .filter(RealtimeEvent.user_id == current_user.id)
        .order_by(RealtimeEvent.id.desc())
        .first()
    )
    return {
        "database_connected": True,
        "dialect": engine.dialect.name,
        "user_id": current_user.id,
        "latest_event_id": latest_event.id if latest_event else None,
        "latest_event_at": latest_event.created_at.isoformat() if (latest_event and latest_event.created_at) else None,
        "global_tables": {
            "users": db.query(User).count(),
            "drugs": db.query(Drug).count(),
            "clinical_trials": db.query(ClinicalTrial).count(),
            "biomarkers": db.query(Biomarker).count(),
            "regulatory_records": db.query(RegulatoryRecord).count(),
        },
        "user_realtime_records": {
            "active_sessions": db.query(UserSession).filter(UserSession.user_id == current_user.id, UserSession.is_active.is_(True)).count(),
            "saved_items": db.query(SavedItem).filter(SavedItem.user_id == current_user.id).count(),
            "search_history": db.query(SearchHistory).filter(SearchHistory.user_id == current_user.id).count(),
            "reports": db.query(Report).filter(Report.user_id == current_user.id).count(),
            "ai_conversations": db.query(AIConversation).filter(AIConversation.user_id == current_user.id).count(),
            "ai_messages": (
                db.query(AIMessage)
                .join(AIConversation, AIMessage.conversation_id == AIConversation.id)
                .filter(AIConversation.user_id == current_user.id)
                .count()
            ),
            "patient_cohorts": db.query(PatientCohort).filter(PatientCohort.user_id == current_user.id).count(),
            "molecule_analyses": db.query(MoleculeAnalysis).filter(MoleculeAnalysis.user_id == current_user.id).count(),
            "realtime_events": db.query(RealtimeEvent).filter(RealtimeEvent.user_id == current_user.id).count(),
        },
    }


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
    sync_manager.persist_event(
        user_id=user.id,
        event="device_connected",
        payload={"session_id": session.id, "platform": session.platform, "device_name": session.device_name},
        session_id=session.id,
    )
    try:
        await websocket.send_json({
            "event": "connected",
            "payload": {"user_id": user.id, "session_id": session.id},
        })
        while True:
            text = await websocket.receive_text()
            if text == "ping":
                _touch_session(session.id)
                await websocket.send_text("pong")
                continue
            try:
                data = json.loads(text)
                if isinstance(data, dict) and data.get("event"):
                    sync_manager.notify_user_sync(
                        user_id=user.id,
                        event=str(data["event"])[:100],
                        payload=data.get("payload") if isinstance(data.get("payload"), dict) else {},
                    )
            except Exception:
                pass
    except WebSocketDisconnect:
        sync_manager.disconnect(user.id, websocket)
    except Exception:
        sync_manager.disconnect(user.id, websocket)
