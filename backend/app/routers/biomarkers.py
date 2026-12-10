from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.database.connection import get_db
from app.models.biomarker import Biomarker
from app.models.drug import Drug
from app.models.clinical_trial import ClinicalTrial
from app.schemas.biomarker import BiomarkerResponse, BiomarkerCreate, BiomarkerListResponse

router = APIRouter(prefix="/biomarkers", tags=["Biomarker Research"])

@router.get("", response_model=BiomarkerListResponse)
def list_biomarkers(
    evidence_level: Optional[str] = None,
    db: Session = Depends(get_db)
):
    query = db.query(Biomarker)
    if evidence_level:
        query = query.filter(Biomarker.evidence_level == evidence_level)
    items = query.order_by(Biomarker.score.desc()).all()
    return BiomarkerListResponse(total=len(items), items=items)

@router.get("/search", response_model=List[BiomarkerResponse])
def search_biomarkers(
    q: str = Query(..., min_length=1),
    limit: int = Query(20, ge=1, le=50),
    db: Session = Depends(get_db)
):
    term = f"%{q.strip()}%"
    results = db.query(Biomarker).filter(
        or_(
            Biomarker.gene_symbol.ilike(term),
            Biomarker.name.ilike(term),
            Biomarker.associated_disease.ilike(term),
            Biomarker.clinical_significance.ilike(term)
        )
    ).limit(limit).all()
    return results

@router.get("/{biomarker_id}", response_model=BiomarkerResponse)
def get_biomarker(biomarker_id: str, db: Session = Depends(get_db)):
    bio = None
    if biomarker_id.isdigit():
        bio = db.query(Biomarker).filter(Biomarker.id == int(biomarker_id)).first()
    if not bio:
        bio = db.query(Biomarker).filter(Biomarker.gene_symbol.ilike(biomarker_id)).first()
    if not bio:
        raise HTTPException(status_code=404, detail="Biomarker not found")
    return bio

@router.get("/{biomarker_id}/drugs")
def get_biomarker_associated_drugs(biomarker_id: str, db: Session = Depends(get_db)):
    bio = None
    if biomarker_id.isdigit():
        bio = db.query(Biomarker).filter(Biomarker.id == int(biomarker_id)).first()
    if not bio:
        bio = db.query(Biomarker).filter(Biomarker.gene_symbol.ilike(biomarker_id)).first()
    if not bio:
        raise HTTPException(status_code=404, detail="Biomarker not found")

    symbol = bio.gene_symbol.lower()
    drugs = db.query(Drug).all()
    associated = [
        d for d in drugs
        if symbol in (d.mechanism or "").lower() or symbol in (d.indication or "").lower() or symbol in d.name.lower()
    ]
    return {"biomarker": bio.gene_symbol, "drugs": associated}

@router.get("/{biomarker_id}/trials")
def get_biomarker_associated_trials(biomarker_id: str, db: Session = Depends(get_db)):
    bio = None
    if biomarker_id.isdigit():
        bio = db.query(Biomarker).filter(Biomarker.id == int(biomarker_id)).first()
    if not bio:
        bio = db.query(Biomarker).filter(Biomarker.gene_symbol.ilike(biomarker_id)).first()
    if not bio:
        raise HTTPException(status_code=404, detail="Biomarker not found")

    symbol = bio.gene_symbol.lower()
    trials = db.query(ClinicalTrial).all()
    associated = [
        t for t in trials
        if symbol in (t.condition or "").lower() or symbol in (t.title or "").lower() or symbol in (t.intervention or "").lower()
    ]
    return {"biomarker": bio.gene_symbol, "trials": associated}
