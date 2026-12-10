import json
from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database.connection import get_db
from app.models.conversation import AIConversation, AIMessage
from app.models.user import User
from app.schemas.assistant import ChatMessageRequest, ChatMessageResponse, ConversationHistoryItem
from app.services.ai_service import ai_service
from app.core.security import get_current_user
from app.services.sync_manager import sync_manager

router = APIRouter(prefix="/assistant", tags=["AI Research Assistant"])


@router.post("/chat", response_model=ChatMessageResponse)
async def chat_with_assistant(
    req: ChatMessageRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = None
    if req.conversation_id:
        conv = db.query(AIConversation).filter(
            AIConversation.id == req.conversation_id,
            AIConversation.user_id == current_user.id,
        ).first()

    if not conv:
        conv = AIConversation(
            user_id=current_user.id,
            title=req.message[:50] + ("..." if len(req.message) > 50 else ""),
        )
        db.add(conv)
        db.commit()
        db.refresh(conv)

    user_msg = AIMessage(
        conversation_id=conv.id,
        role="user",
        content=req.message,
    )
    db.add(user_msg)
    db.commit()

    past_messages = (
        db.query(AIMessage)
        .filter(AIMessage.conversation_id == conv.id)
        .order_by(AIMessage.created_at.asc())
        .limit(8)
        .all()
    )
    history_ctx = [{"role": m.role, "content": m.content} for m in past_messages]

    ai_result = await ai_service.generate_response(req.message, history_ctx, db=db)

    sources_json = json.dumps([s.model_dump() for s in ai_result["sources"]])

    ai_msg = AIMessage(
        conversation_id=conv.id,
        role="assistant",
        content=ai_result["content"],
        sources_json=sources_json,
    )
    db.add(ai_msg)
    db.commit()
    db.refresh(ai_msg)
    sync_manager.notify_user_sync(current_user.id, "assistant_updated", {"conversation_id": conv.id})

    return ChatMessageResponse(
        id=ai_msg.id,
        conversation_id=conv.id,
        role="assistant",
        content=ai_msg.content,
        sources=ai_result["sources"],
        created_at=ai_msg.created_at,
    )


@router.get("/history", response_model=List[ConversationHistoryItem])
def get_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    convs = (
        db.query(AIConversation)
        .filter(AIConversation.user_id == current_user.id)
        .order_by(AIConversation.created_at.desc())
        .all()
    )

    items = []
    for c in convs:
        last_m = db.query(AIMessage).filter(AIMessage.conversation_id == c.id).order_by(AIMessage.created_at.desc()).first()
        cnt = db.query(AIMessage).filter(AIMessage.conversation_id == c.id).count()
        items.append(ConversationHistoryItem(
            id=c.id,
            title=c.title,
            created_at=c.created_at,
            message_count=cnt,
            last_message=last_m.content[:100] if last_m else None,
        ))
    return items


@router.delete("/history")
def clear_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.query(AIConversation).filter(AIConversation.user_id == current_user.id).delete()
    db.commit()
    sync_manager.notify_user_sync(current_user.id, "assistant_updated", {"cleared": True})
    return {"status": "success", "message": "All research conversations cleared."}
