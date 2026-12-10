from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.models.search_history import SearchHistory
from app.models.user import User
from app.core.security import get_current_user
from app.services.sync_manager import sync_manager

router = APIRouter(prefix="/search-history", tags=["Search History Sync"])


class SearchHistoryCreate(BaseModel):
    query: str = Field(..., min_length=1, max_length=255)
    category: str = Field(default="All", max_length=50)


class SearchHistoryItem(BaseModel):
    id: int
    query: str
    category: str

    class Config:
        from_attributes = True


@router.get("", response_model=List[SearchHistoryItem])
def get_search_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(SearchHistory)
        .filter(SearchHistory.user_id == current_user.id)
        .order_by(SearchHistory.created_at.desc())
        .limit(15)
        .all()
    )
    return rows


@router.post("", response_model=SearchHistoryItem, status_code=status.HTTP_201_CREATED)
def add_search_history(
    req: SearchHistoryCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    clean = req.query.strip()
    if not clean:
        raise HTTPException(status_code=400, detail="Search query cannot be empty")

    # Deduplicate existing same query for this user so latest floats to top
    db.query(SearchHistory).filter(
        SearchHistory.user_id == current_user.id,
        SearchHistory.query.ilike(clean),
    ).delete(synchronize_session=False)

    entry = SearchHistory(
        user_id=current_user.id,
        query=clean,
        category=req.category.strip() or "All",
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    sync_manager.notify_user_sync(current_user.id, "search_history_updated", {"query": clean})
    return entry


@router.delete("")
def clear_search_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.query(SearchHistory).filter(SearchHistory.user_id == current_user.id).delete()
    db.commit()
    sync_manager.notify_user_sync(current_user.id, "search_history_updated", {"cleared": True})
    return {"status": "success", "message": "Search history cleared."}

