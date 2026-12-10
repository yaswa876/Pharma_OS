from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, Float, DateTime
from app.database.connection import Base

class Drug(Base):
    __tablename__ = "drugs"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), unique=True, index=True, nullable=False)
    generic_name = Column(String(255), index=True)
    brand_name = Column(String(255), index=True)
    drug_class = Column(String(255), index=True)
    mechanism = Column(Text)
    indication = Column(Text, index=True)
    approval_status = Column(String(100), default="Approved")  # Approved, Investigational, Pre-clinical
    molecular_formula = Column(String(100))
    molecular_weight = Column(Float)
    smiles = Column(Text)
    log_p = Column(Float, nullable=True)
    tpsa = Column(Float, nullable=True)
    h_donors = Column(Integer, nullable=True)
    h_acceptors = Column(Integer, nullable=True)
    rotatable_bonds = Column(Integer, nullable=True)
    dosage = Column(Text)
    side_effects = Column(Text)
    drug_interactions = Column(Text)
    contraindications = Column(Text)
    source = Column(String(255), default="OpenFDA / RxNorm")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
