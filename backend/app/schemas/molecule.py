from typing import Optional, Dict, Any, List
from pydantic import BaseModel

class MoleculeAnalyzeRequest(BaseModel):
    smiles: Optional[str] = None
    compound_name: Optional[str] = None

class LipinskiRuleResult(BaseModel):
    rule: str
    threshold: str
    value: float
    passed: bool

class MoleculeProperties(BaseModel):
    smiles: str
    compound_name: Optional[str] = None
    molecular_formula: str
    molecular_weight: float
    log_p: float
    tpsa: float
    h_donors: int
    h_acceptors: int
    rotatable_bonds: int
    heavy_atoms: int
    aromatic_rings: int
    lipinski_violations: int
    lipinski_passed: bool
    lipinski_breakdown: List[LipinskiRuleResult]

class MoleculeStructureResponse(BaseModel):
    smiles: str
    svg_2d: str
    compound_name: Optional[str] = None
    properties: MoleculeProperties
