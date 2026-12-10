from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel

class TrialBase(BaseModel):
    nct_id: str
    title: str
    phase: Optional[str] = "Phase 2"
    status: Optional[str] = "RECRUITING"
    condition: Optional[str] = None
    intervention: Optional[str] = None
    sponsor: Optional[str] = None
    enrollment: Optional[int] = None
    start_date: Optional[str] = None
    completion_date: Optional[str] = None
    study_design: Optional[str] = None
    eligibility_criteria: Optional[str] = None
    primary_outcomes: Optional[str] = None
    secondary_outcomes: Optional[str] = None
    locations: Optional[str] = None
    source_url: Optional[str] = None

class TrialCreate(TrialBase):
    pass

class TrialResponse(TrialBase):
    id: int
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class TrialListResponse(BaseModel):
    total: int
    page: int
    limit: int
    items: List[TrialResponse]
