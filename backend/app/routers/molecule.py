from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.models.drug import Drug
from app.models.molecule_analysis import MoleculeAnalysis
from app.models.user import User
from app.schemas.molecule import MoleculeAnalyzeRequest, MoleculeProperties, MoleculeStructureResponse
from app.services.molecule_service import molecule_service
from app.services.sync_manager import sync_manager
from app.core.security import get_current_user, get_optional_current_user

router = APIRouter(prefix="/molecule", tags=["Molecule Analyzer"])


class MoleculeHistoryItem(BaseModel):
    id: int
    compound_name: Optional[str] = None
    smiles: str
    molecular_formula: Optional[str] = None
    molecular_weight: Optional[float] = None
    logp: Optional[float] = None
    tpsa: Optional[float] = None
    hbd: Optional[int] = None
    hba: Optional[int] = None
    lipinski_passed: bool = True
    qed_score: Optional[float] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


def _persist_molecule_analysis(
    db: Session,
    smiles: str,
    props: MoleculeProperties,
    user: Optional[User] = None,
    drug_id: Optional[int] = None,
) -> Optional[MoleculeAnalysis]:
    try:
        record = MoleculeAnalysis(
            user_id=user.id if user else None,
            drug_id=drug_id,
            compound_name=props.compound_name,
            smiles=smiles,
            molecular_formula=props.molecular_formula,
            molecular_weight=props.molecular_weight,
            logp=props.log_p,
            tpsa=props.tpsa,
            hbd=props.h_donors,
            hba=props.h_acceptors,
            lipinski_passed=props.lipinski_passed,
            qed_score=getattr(props, "qed_score", None),
            properties_json=props.model_dump_json(),
        )
        db.add(record)
        db.commit()
        db.refresh(record)
        if user:
            sync_manager.notify_user_sync(
                user.id,
                "molecule_analyzed",
                {
                    "analysis_id": record.id,
                    "compound_name": record.compound_name,
                    "smiles": record.smiles,
                },
            )
        return record
    except Exception:
        db.rollback()
        return None


@router.get("/history", response_model=List[MoleculeHistoryItem])
def get_molecule_history(
    limit: int = Query(30, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(MoleculeAnalysis)
        .filter(MoleculeAnalysis.user_id == current_user.id)
        .order_by(MoleculeAnalysis.created_at.desc())
        .limit(limit)
        .all()
    )


@router.post("/analyze", response_model=MoleculeProperties)
def analyze_molecule(
    req: MoleculeAnalyzeRequest,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    smiles = req.smiles
    name = req.compound_name
    matched_drug_id = None

    if not smiles and name:
        drug = db.query(Drug).filter(Drug.name.ilike(name.strip())).first()
        if drug:
            matched_drug_id = drug.id
            if drug.smiles:
                smiles = drug.smiles
        if not smiles:
            smiles = "CC(=O)OC1=CC=CC=C1C(=O)O"  # fallback default to Aspirin

    if not smiles:
        smiles = "CC(=O)OC1=CC=CC=C1C(=O)O"

    props = molecule_service.analyze_smiles(smiles, name=name)
    _persist_molecule_analysis(db, smiles=smiles, props=props, user=current_user, drug_id=matched_drug_id)
    return props


@router.post("/structure", response_model=MoleculeStructureResponse)
def get_molecule_structure(
    req: MoleculeAnalyzeRequest,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    smiles = req.smiles
    name = req.compound_name
    matched_drug_id = None

    if not smiles and name:
        drug = db.query(Drug).filter(Drug.name.ilike(name.strip())).first()
        if drug:
            matched_drug_id = drug.id
            if drug.smiles:
                smiles = drug.smiles

    if not smiles:
        smiles = "CC(=O)OC1=CC=CC=C1C(=O)O"

    props = molecule_service.analyze_smiles(smiles, name=name)
    svg = molecule_service.generate_2d_svg(smiles, compound_name=name or props.compound_name or "Molecule")
    _persist_molecule_analysis(db, smiles=smiles, props=props, user=current_user, drug_id=matched_drug_id)

    return MoleculeStructureResponse(
        smiles=smiles,
        svg_2d=svg,
        compound_name=name or props.compound_name,
        properties=props,
    )


@router.get("/{drug_id}", response_model=MoleculeStructureResponse)
def get_drug_molecule(drug_id: int, db: Session = Depends(get_db)):
    drug = db.query(Drug).filter(Drug.id == drug_id).first()
    if not drug:
        raise HTTPException(status_code=404, detail="Drug not found")

    smiles = drug.smiles or "CC(=O)OC1=CC=CC=C1C(=O)O"
    props = molecule_service.analyze_smiles(smiles, name=drug.name)
    svg = molecule_service.generate_2d_svg(smiles, compound_name=drug.name)

    return MoleculeStructureResponse(
        smiles=smiles,
        svg_2d=svg,
        compound_name=drug.name,
        properties=props,
    )
