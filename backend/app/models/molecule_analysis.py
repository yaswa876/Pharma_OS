from sqlalchemy import Column, Integer, String, Float, Boolean, Text, DateTime, ForeignKey
from sqlalchemy.sql import func
from app.database.connection import Base


class MoleculeAnalysis(Base):
    """Persistent record of real-time molecular property analyses."""

    __tablename__ = "molecule_analyses"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    drug_id = Column(Integer, ForeignKey("drugs.id", ondelete="SET NULL"), nullable=True, index=True)
    compound_name = Column(String(255), nullable=True, index=True)
    smiles = Column(Text, nullable=False)
    molecular_formula = Column(String(120), nullable=True)
    molecular_weight = Column(Float, nullable=True)
    logp = Column(Float, nullable=True)
    tpsa = Column(Float, nullable=True)
    hbd = Column(Integer, nullable=True)
    hba = Column(Integer, nullable=True)
    lipinski_passed = Column(Boolean, default=True)
    qed_score = Column(Float, nullable=True)
    properties_json = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)
