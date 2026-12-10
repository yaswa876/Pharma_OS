from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, Float, DateTime
from app.database.connection import Base

class Biomarker(Base):
    __tablename__ = "biomarkers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False, index=True)
    gene_symbol = Column(String(50), unique=True, index=True, nullable=False)
    description = Column(Text)
    associated_disease = Column(String(255), index=True)
    clinical_significance = Column(Text)
    evidence_level = Column(String(50), default="Level 1A")  # Level 1A, Level 1B, Level 2A, Level 2B, Level 3
    clinical_relevance = Column(Float, default=25.0)  # out of 25
    evidence_quality = Column(Float, default=20.0)    # out of 20
    validation_strength = Column(Float, default=20.0) # out of 20
    diagnostic_utility = Column(Float, default=15.0)  # out of 15
    therapeutic_association = Column(Float, default=20.0) # out of 20
    score = Column(Float, default=95.0) # aggregate 0-100
    methodology_note = Column(Text)
    source = Column(String(255), default="OncoKB / ClinVar / PubMed")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
