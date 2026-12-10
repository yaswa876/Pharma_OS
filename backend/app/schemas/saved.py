from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel

class SavedItemCreate(BaseModel):
    item_type: str  # drug, trial, biomarker, regulatory, report
    item_id: str
    item_title: str
    item_subtitle: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None

class SavedItemResponse(BaseModel):
    id: int
    user_id: int
    item_type: str
    item_id: str
    item_title: str
    item_subtitle: Optional[str] = None
    metadata_json: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class SavedItemListResponse(BaseModel):
    total: int
    items: List[SavedItemResponse]
