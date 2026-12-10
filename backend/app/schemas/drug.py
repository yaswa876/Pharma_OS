from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel

class DrugBase(BaseModel):
    name: str
    generic_name: Optional[str] = None
    brand_name: Optional[str] = None
    drug_class: Optional[str] = None
    mechanism: Optional[str] = None
    indication: Optional[str] = None
    approval_status: Optional[str] = "Approved"
    molecular_formula: Optional[str] = None
    molecular_weight: Optional[float] = None
    smiles: Optional[str] = None
    log_p: Optional[float] = None
    tpsa: Optional[float] = None
    h_donors: Optional[int] = None
    h_acceptors: Optional[int] = None
    rotatable_bonds: Optional[int] = None
    dosage: Optional[str] = None
    side_effects: Optional[str] = None
    drug_interactions: Optional[str] = None
    contraindications: Optional[str] = None
    source: Optional[str] = "OpenFDA / RxNorm"

class DrugCreate(DrugBase):
    pass

class DrugUpdate(BaseModel):
    name: Optional[str] = None
    generic_name: Optional[str] = None
    brand_name: Optional[str] = None
    drug_class: Optional[str] = None
    mechanism: Optional[str] = None
    indication: Optional[str] = None
    approval_status: Optional[str] = None
    molecular_formula: Optional[str] = None
    molecular_weight: Optional[float] = None
    smiles: Optional[str] = None
    dosage: Optional[str] = None
    side_effects: Optional[str] = None
    drug_interactions: Optional[str] = None
    contraindications: Optional[str] = None

class DrugResponse(DrugBase):
    id: int
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class DrugListResponse(BaseModel):
    total: int
    page: int
    limit: int
    items: List[DrugResponse]
