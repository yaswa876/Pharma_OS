from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, DateTime
from app.database.connection import Base

class ClinicalTrial(Base):
    __tablename__ = "clinical_trials"

    id = Column(Integer, primary_key=True, index=True)
    nct_id = Column(String(50), unique=True, index=True, nullable=False)
    title = Column(Text, nullable=False, index=True)
    phase = Column(String(50), index=True)  # Phase 1, Phase 2, Phase 3, Phase 4, Not Applicable
    status = Column(String(100), index=True)  # RECRUITING, ACTIVE_NOT_RECRUITING, COMPLETED, TERMINATED
    condition = Column(String(255), index=True)
    intervention = Column(String(255), index=True)
    sponsor = Column(String(255), index=True)
    enrollment = Column(Integer)
    start_date = Column(String(50))
    completion_date = Column(String(50))
    study_design = Column(Text)
    eligibility_criteria = Column(Text)
    primary_outcomes = Column(Text)
    secondary_outcomes = Column(Text)
    locations = Column(Text)
    source_url = Column(String(500))
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
