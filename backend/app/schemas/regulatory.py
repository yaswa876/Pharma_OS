from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel

class RegulatoryBase(BaseModel):
    drug_id: Optional[int] = None
    drug_name: str
    agency: str  # FDA, EMA, PMDA, MHRA, Health Canada, CDSCO
    event_type: str  # Approval, Safety Alert, Label Update, Recall
    event_date: str
    status: Optional[str] = "Approved"
    description: str
    source_url: Optional[str] = None

class RegulatoryCreate(RegulatoryBase):
    pass

class RegulatoryResponse(RegulatoryBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True

class RegulatoryTimelineEvent(BaseModel):
    phase: str
    date: str
    description: str
    agency: str
    status: str

class RegulatoryTimelineResponse(BaseModel):
    drug_name: str
    timeline: List[RegulatoryTimelineEvent]
