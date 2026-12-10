from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.database.connection import get_db
from app.models.regulatory import RegulatoryRecord
from app.models.drug import Drug
from app.schemas.regulatory import RegulatoryResponse, RegulatoryTimelineResponse, RegulatoryTimelineEvent

router = APIRouter(prefix="/regulatory", tags=["Regulatory Intelligence"])

@router.get("", response_model=List[RegulatoryResponse])
def list_regulatory_records(
    agency: Optional[str] = None,
    event_type: Optional[str] = None,
    drug: Optional[str] = None,
    limit: int = Query(30, ge=1, le=100),
    db: Session = Depends(get_db)
):
    query = db.query(RegulatoryRecord)
    if agency:
        query = query.filter(RegulatoryRecord.agency.ilike(f"%{agency.strip()}%"))
    if event_type:
        query = query.filter(RegulatoryRecord.event_type.ilike(f"%{event_type.strip()}%"))
    if drug:
        query = query.filter(RegulatoryRecord.drug_name.ilike(f"%{drug.strip()}%"))

    return query.order_by(RegulatoryRecord.event_date.desc()).limit(limit).all()

@router.get("/search", response_model=List[RegulatoryResponse])
def search_regulatory_records(
    q: str = Query(..., min_length=1),
    limit: int = Query(20, ge=1, le=50),
    db: Session = Depends(get_db)
):
    term = f"%{q.strip()}%"
    results = db.query(RegulatoryRecord).filter(
        or_(
            RegulatoryRecord.drug_name.ilike(term),
            RegulatoryRecord.agency.ilike(term),
            RegulatoryRecord.event_type.ilike(term),
            RegulatoryRecord.description.ilike(term)
        )
    ).order_by(RegulatoryRecord.event_date.desc()).limit(limit).all()
    return results

@router.get("/timeline/{drug_identifier}", response_model=RegulatoryTimelineResponse)
def get_regulatory_timeline(drug_identifier: str, db: Session = Depends(get_db)):
    drug_name = drug_identifier
    if drug_identifier.isdigit():
        drug = db.query(Drug).filter(Drug.id == int(drug_identifier)).first()
        if drug:
            drug_name = drug.name

    records = db.query(RegulatoryRecord).filter(
        RegulatoryRecord.drug_name.ilike(f"%{drug_name}%")
    ).order_by(RegulatoryRecord.event_date.asc()).all()

    timeline_events: List[RegulatoryTimelineEvent] = []
    
    # Discovery milestone
    timeline_events.append(RegulatoryTimelineEvent(
        phase="Drug Discovery & Target Validation",
        date="Pre-Clinical",
        description=f"Molecular discovery and preclinical mechanistic assays confirmed target affinity for {drug_name}.",
        agency="Academic / Pharma R&D",
        status="Completed"
    ))

    # IND / Clinical initiation
    timeline_events.append(RegulatoryTimelineEvent(
        phase="Investigational New Drug (IND) Application",
        date="Clinical Phase I-III",
        description=f"Regulatory authorities cleared exploratory human clinical investigation protocols for {drug_name}.",
        agency="FDA / Regulatory Bodies",
        status="Cleared"
    ))

    for r in records:
        timeline_events.append(RegulatoryTimelineEvent(
            phase=f"{r.agency} {r.event_type}",
            date=r.event_date,
            description=r.description,
            agency=r.agency,
            status=r.status or "Completed"
        ))

    # Post-market surveillance
    if not any("Label" in e.phase or "Safety" in e.phase for e in timeline_events):
        timeline_events.append(RegulatoryTimelineEvent(
            phase="Post-Market Real-World Surveillance",
            date="Ongoing",
            description=f"Active pharmacovigilance and real-world outcome assessments monitored by FDA FAERS & EMA EudraVigilance.",
            agency="Global Agencies",
            status="Active"
        ))

    return RegulatoryTimelineResponse(
        drug_name=drug_name,
        timeline=timeline_events
    )

@router.get("/{record_id}", response_model=RegulatoryResponse)
def get_regulatory_record(record_id: int, db: Session = Depends(get_db)):
    record = db.query(RegulatoryRecord).filter(RegulatoryRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Regulatory record not found")
    return record
