from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel

class BiomarkerScoreBreakdown(BaseModel):
    clinical_relevance: float  # out of 25
    evidence_quality: float    # out of 20
    validation_strength: float # out of 20
    diagnostic_utility: float  # out of 15
    therapeutic_association: float # out of 20
    total_score: float         # out of 100
    methodology_note: str

class BiomarkerBase(BaseModel):
    name: str
    gene_symbol: str
    description: Optional[str] = None
    associated_disease: Optional[str] = None
    clinical_significance: Optional[str] = None
    evidence_level: Optional[str] = "Level 1A"
    clinical_relevance: Optional[float] = 25.0
    evidence_quality: Optional[float] = 20.0
    validation_strength: Optional[float] = 20.0
    diagnostic_utility: Optional[float] = 15.0
    therapeutic_association: Optional[float] = 20.0
    score: Optional[float] = 95.0
    methodology_note: Optional[str] = "Transparent multi-factor scientific index evaluating diagnostic, therapeutic, and clinical trial evidence strength. Not a medical prognosis."
    source: Optional[str] = "OncoKB / ClinVar / PubMed"

class BiomarkerCreate(BiomarkerBase):
    pass

class BiomarkerResponse(BiomarkerBase):
    id: int
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class BiomarkerListResponse(BaseModel):
    total: int
    items: List[BiomarkerResponse]
