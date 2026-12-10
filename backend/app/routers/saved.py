import json
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database.connection import get_db
from app.models.saved_item import SavedItem
from app.models.user import User
from app.schemas.saved import SavedItemCreate, SavedItemResponse, SavedItemListResponse
from app.core.security import get_current_user
from app.services.sync_manager import sync_manager

router = APIRouter(prefix="/saved", tags=["Saved Items"])


@router.get("", response_model=SavedItemListResponse)
def get_saved_items(
    item_type: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(SavedItem).filter(SavedItem.user_id == current_user.id)
    if item_type and item_type.lower() != "all":
        query = query.filter(SavedItem.item_type == item_type.lower())

    items = query.order_by(SavedItem.created_at.desc()).all()
    return SavedItemListResponse(total=len(items), items=items)


@router.post("", response_model=SavedItemResponse, status_code=status.HTTP_201_CREATED)
def save_item(
    item_in: SavedItemCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = db.query(SavedItem).filter(
        SavedItem.user_id == current_user.id,
        SavedItem.item_type == item_in.item_type.lower(),
        SavedItem.item_id == item_in.item_id,
    ).first()

    if existing:
        return existing

    saved = SavedItem(
        user_id=current_user.id,
        item_type=item_in.item_type.lower(),
        item_id=item_in.item_id,
        item_title=item_in.item_title,
        item_subtitle=item_in.item_subtitle,
        metadata_json=json.dumps(item_in.metadata) if item_in.metadata else None,
    )
    db.add(saved)
    db.commit()
    db.refresh(saved)
    sync_manager.notify_user_sync(current_user.id, "saved_updated", {"action": "add", "item_id": saved.item_id})
    return saved


@router.delete("/{item_id}")
def delete_saved_item(
    item_id: str,
    item_type: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(SavedItem).filter(SavedItem.user_id == current_user.id)
    if item_id.isdigit():
        target = query.filter(SavedItem.id == int(item_id)).first()
    else:
        target = query.filter(SavedItem.item_id == item_id).first()

    if not target and item_type:
        target = query.filter(SavedItem.item_id == item_id, SavedItem.item_type == item_type.lower()).first()

    if not target:
        raise HTTPException(status_code=404, detail="Saved item not found")

    db.delete(target)
    db.commit()
    sync_manager.notify_user_sync(current_user.id, "saved_updated", {"action": "delete", "item_id": item_id})
    return {"status": "success", "message": "Item removed from saved items."}
