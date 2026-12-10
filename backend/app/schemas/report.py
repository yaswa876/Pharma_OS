from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel

class ReportGenerateRequest(BaseModel):
    report_type: str  # drug, trial, biomarker, regulatory, stratification
    target_id: Optional[str] = None
    target_name: Optional[str] = None
    format: str = "PDF"  # PDF, CSV, Excel
    include_trials: bool = True
    include_regulatory: bool = True
    include_literature: bool = True

class ReportResponse(BaseModel):
    id: int
    user_id: int
    report_type: str
    title: str
    file_path: Optional[str] = None
    file_format: str
    file_size: str
    download_url: str
    created_at: datetime

    class Config:
        from_attributes = True

class ReportListResponse(BaseModel):
    total: int
    items: List[ReportResponse]
