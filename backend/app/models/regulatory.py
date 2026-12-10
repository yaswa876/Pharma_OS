from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
from app.database.connection import Base

class RegulatoryRecord(Base):
    __tablename__ = "regulatory_records"

    id = Column(Integer, primary_key=True, index=True)
    drug_id = Column(Integer, ForeignKey("drugs.id", ondelete="SET NULL"), nullable=True)
    drug_name = Column(String(255), index=True, nullable=False)
    agency = Column(String(50), index=True, nullable=False)  # FDA, EMA, PMDA, MHRA, Health Canada, CDSCO
    event_type = Column(String(100), index=True, nullable=False)  # Approval, Safety Alert, Label Update, Recall, Orphan Designation
    event_date = Column(String(50), nullable=False)
    status = Column(String(50), default="Approved")
    description = Column(Text, nullable=False)
    source_url = Column(String(500), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
