from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.database.connection import Base

class PatientCohort(Base):
    __tablename__ = "patient_cohorts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    cohort_name = Column(String(255), nullable=False)
    criteria = Column(Text, nullable=False)  # JSON-encoded criteria
    results = Column(Text, nullable=False)   # JSON-encoded results
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    user = relationship("User", back_populates="cohorts")
