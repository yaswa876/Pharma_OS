from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.database.connection import get_db
from app.models.drug import Drug
from app.models.clinical_trial import ClinicalTrial
from app.models.regulatory import RegulatoryRecord
from app.models.user import User
from app.schemas.drug import DrugResponse, DrugCreate, DrugUpdate, DrugListResponse
from app.core.security import get_current_user, get_optional_current_user
from app.integrations.openfda import openfda_client
from app.services.sync_manager import sync_manager

router = APIRouter(prefix="/drugs", tags=["Drug Intelligence"])

@router.get("", response_model=DrugListResponse)
def list_drugs(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    drug_class: Optional[str] = None,
    approval_status: Optional[str] = None,
    db: Session = Depends(get_db)
):
    query = db.query(Drug)
    if drug_class:
        query = query.filter(Drug.drug_class.ilike(f"%{drug_class}%"))
    if approval_status:
        query = query.filter(Drug.approval_status == approval_status)

    total = query.count()
    items = query.order_by(Drug.name.asc()).offset((page - 1) * limit).limit(limit).all()
    return DrugListResponse(total=total, page=page, limit=limit, items=items)

@router.get("/search", response_model=List[DrugResponse])
async def search_drugs(
    q: str = Query(..., min_length=1),
    limit: int = Query(20, ge=1, le=50),
    live: bool = Query(False, description="Force live OpenFDA fetch and persist to database"),
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db)
):
    search_term = f"%{q.strip()}%"
    results = db.query(Drug).filter(
        or_(
            Drug.name.ilike(search_term),
            Drug.generic_name.ilike(search_term),
            Drug.brand_name.ilike(search_term),
            Drug.indication.ilike(search_term),
            Drug.drug_class.ilike(search_term)
        )
    ).limit(limit).all()

    # Query OpenFDA for live label when local DB has no match or live=true is requested
    if (len(results) == 0 or live) and len(q.strip()) > 2:
        fda_data = await openfda_client.search_drug_label(q.strip())
        if fda_data and fda_data.get("brand_name"):
            brand_name = fda_data.get("brand_name", q.strip().title())
            existing = db.query(Drug).filter(Drug.name.ilike(brand_name)).first()
            if existing:
                if fda_data.get("indications_and_usage"):
                    existing.indication = fda_data["indications_and_usage"]
                if fda_data.get("adverse_reactions"):
                    existing.side_effects = fda_data["adverse_reactions"]
                if fda_data.get("dosage_and_administration"):
                    existing.dosage = fda_data["dosage_and_administration"]
                db.commit()
                db.refresh(existing)
                if existing not in results:
                    results.insert(0, existing)
                if current_user:
                    sync_manager.notify_user_sync(current_user.id, "drug_synced_live", {"drug_id": existing.id, "name": existing.name})
            else:
                new_drug = Drug(
                    name=brand_name,
                    generic_name=fda_data.get("generic_name", q.strip().lower()),
                    brand_name=fda_data.get("brand_name"),
                    drug_class="Pharmaceutical Compound",
                    mechanism=fda_data.get("mechanism_of_action", "Inhibition of biological target enzyme."),
                    indication=fda_data.get("indications_and_usage", "Indicated for conditions diagnosed in clinical practice."),
                    approval_status="Approved",
                    dosage=fda_data.get("dosage_and_administration", "Refer to package insert for full dosing schedule."),
                    side_effects=fda_data.get("adverse_reactions", "Refer to clinical trial safety summary."),
                    drug_interactions=fda_data.get("drug_interactions", "Consult comprehensive drug interaction compendium."),
                    contraindications=fda_data.get("contraindications", "Hypersensitivity to active ingredient."),
                    source="OpenFDA Official Label API"
                )
                try:
                    db.add(new_drug)
                    db.commit()
                    db.refresh(new_drug)
                    results = [new_drug] + [r for r in results if r.id != new_drug.id]
                    if current_user:
                        sync_manager.notify_user_sync(current_user.id, "drug_synced_live", {"drug_id": new_drug.id, "name": new_drug.name})
                except Exception:
                    db.rollback()

    return results

@router.get("/{drug_id}", response_model=DrugResponse)
def get_drug(drug_id: int, db: Session = Depends(get_db)):
    drug = db.query(Drug).filter(Drug.id == drug_id).first()
    if not drug:
        raise HTTPException(status_code=404, detail="Drug not found")
    return drug

@router.get("/{drug_id}/trials")
def get_drug_trials(drug_id: int, db: Session = Depends(get_db)):
    drug = db.query(Drug).filter(Drug.id == drug_id).first()
    if not drug:
        raise HTTPException(status_code=404, detail="Drug not found")

    # Match trials by drug name or brand name or indication
    names = [drug.name.lower()]
    if drug.generic_name:
        names.append(drug.generic_name.lower())
    if drug.brand_name:
        names.append(drug.brand_name.lower())

    all_trials = db.query(ClinicalTrial).all()
    matching = [
        t for t in all_trials
        if any(n in (t.intervention or "").lower() or n in (t.title or "").lower() for n in names)
    ]
    # If no exact match, find by condition/indication overlap
    if not matching and drug.indication:
        first_ind = drug.indication.split(",")[0].strip().lower()
        matching = [t for t in all_trials if first_ind in (t.condition or "").lower()]

    return {"drug_id": drug_id, "drug_name": drug.name, "trials": matching[:10]}

@router.get("/{drug_id}/regulatory")
def get_drug_regulatory(drug_id: int, db: Session = Depends(get_db)):
    drug = db.query(Drug).filter(Drug.id == drug_id).first()
    if not drug:
        raise HTTPException(status_code=404, detail="Drug not found")

    records = db.query(RegulatoryRecord).filter(
        or_(
            RegulatoryRecord.drug_id == drug_id,
            RegulatoryRecord.drug_name.ilike(f"%{drug.name}%")
        )
    ).order_by(RegulatoryRecord.event_date.desc()).all()

    return {"drug_id": drug_id, "drug_name": drug.name, "records": records}

@router.post("", response_model=DrugResponse, status_code=status.HTTP_201_CREATED)
def create_drug(
    drug_in: DrugCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    existing = db.query(Drug).filter(Drug.name.ilike(drug_in.name)).first()
    if existing:
        raise HTTPException(status_code=400, detail="Drug with this name already exists")
    drug = Drug(**drug_in.model_dump())
    db.add(drug)
    db.commit()
    db.refresh(drug)
    sync_manager.notify_user_sync(current_user.id, "drug_created", {"drug_id": drug.id, "name": drug.name})
    return drug

@router.put("/{drug_id}", response_model=DrugResponse)
def update_drug(
    drug_id: int,
    drug_in: DrugUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    drug = db.query(Drug).filter(Drug.id == drug_id).first()
    if not drug:
        raise HTTPException(status_code=404, detail="Drug not found")
    update_data = drug_in.model_dump(exclude_unset=True)
    for field, val in update_data.items():
        setattr(drug, field, val)
    db.commit()
    db.refresh(drug)
    return drug

@router.delete("/{drug_id}")
def delete_drug(
    drug_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    drug = db.query(Drug).filter(Drug.id == drug_id).first()
    if not drug:
        raise HTTPException(status_code=404, detail="Drug not found")
    db.delete(drug)
    db.commit()
    return {"status": "success", "message": f"Drug {drug.name} deleted successfully"}
