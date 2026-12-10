from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel

class StratificationCriteria(BaseModel):
    disease: str
    biomarker_status: Optional[str] = None
    genetic_mutation: Optional[str] = None
    gene_expression: Optional[str] = None
    age_group: Optional[str] = None  # All, Pediatric (<18), Adult (18-64), Geriatric (65+)
    disease_stage: Optional[str] = None  # Stage I, Stage II, Stage III, Stage IV / Metastatic
    smoking_status: Optional[str] = None # Smoker, Non-smoker, Former smoker, Any
    previous_treatment: Optional[str] = None # Treatment-naive, 1st-line progressor, Multi-refractory

class CohortSummary(BaseModel):
    cohort_name: str
    total_estimated_prevalence: str
    prevalence_percentage: str
    confidence_tier: str
    data_source_note: str

class MatchingTrial(BaseModel):
    nct_id: str
    title: str
    phase: str
    status: str
    condition: str
    match_rationale: str

class TargetedTherapy(BaseModel):
    drug_name: str
    drug_class: str
    status: str
    evidence_level: str

class StratificationResponse(BaseModel):
    id: Optional[int] = None
    cohort_name: str
    selected_criteria: StratificationCriteria
    summary: CohortSummary
    matching_trials: List[MatchingTrial]
    targeted_therapies: List[TargetedTherapy]
    scientific_rationale: str
    references: List[str]
    disclaimer: str

class CohortHistoryItem(BaseModel):
    id: int
    cohort_name: str
    criteria: Dict[str, Any]
    results: Dict[str, Any]
    created_at: datetime

    class Config:
        from_attributes = True
