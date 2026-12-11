from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.database.connection import get_db
from app.models.clinical_trial import ClinicalTrial
from app.models.drug import Drug
from app.models.saved_item import SavedItem
from app.models.user import User
from app.schemas.trial import TrialResponse, TrialCreate, TrialListResponse
from app.core.security import get_current_user, get_optional_current_user
from app.integrations.clinicaltrials import clinical_trials_client
from app.services.sync_manager import sync_manager

router = APIRouter(prefix="/trials", tags=["Clinical Trials"])

@router.get("", response_model=TrialListResponse)
def list_trials(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    phase: Optional[str] = None,
    status: Optional[str] = None,
    db: Session = Depends(get_db)
):
    query = db.query(ClinicalTrial)
    if phase:
        query = query.filter(ClinicalTrial.phase.ilike(f"%{phase}%"))
    if status:
        query = query.filter(ClinicalTrial.status.ilike(f"%{status}%"))

    total = query.count()
    items = query.order_by(ClinicalTrial.id.desc()).offset((page - 1) * limit).limit(limit).all()
    return TrialListResponse(total=total, page=page, limit=limit, items=items)

@router.get("/search", response_model=List[TrialResponse])
async def search_trials(
    q: Optional[str] = None,
    condition: Optional[str] = None,
    phase: Optional[str] = None,
    status: Optional[str] = None,
    limit: int = Query(20, ge=1, le=50),
    live: bool = Query(False, description="Force live ClinicalTrials.gov v2 fetch and persist to database"),
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db)
):
    query = db.query(ClinicalTrial)
    if q:
        term = f"%{q.strip()}%"
        query = query.filter(
            or_(
                ClinicalTrial.nct_id.ilike(term),
                ClinicalTrial.title.ilike(term),
                ClinicalTrial.condition.ilike(term),
                ClinicalTrial.intervention.ilike(term),
                ClinicalTrial.sponsor.ilike(term)
            )
        )
    if condition:
        query = query.filter(ClinicalTrial.condition.ilike(f"%{condition.strip()}%"))
    if phase:
        query = query.filter(ClinicalTrial.phase.ilike(f"%{phase.strip()}%"))
    if status:
        query = query.filter(ClinicalTrial.status.ilike(f"%{status.strip()}%"))

    local_results = query.limit(limit).all()
    if local_results and not live:
        return local_results

    # Fetch live from ClinicalTrials.gov API v2 and persist into clinical_trials table
    live_trials = await clinical_trials_client.search_studies(
        query=q,
        condition=condition,
        phase=phase,
        status=status,
        page_size=limit
    )

    saved_items = []
    newly_inserted = 0
    for item in live_trials:
        existing = db.query(ClinicalTrial).filter(ClinicalTrial.nct_id == item["nct_id"]).first()
        if not existing:
            new_trial = ClinicalTrial(**item)
            try:
                db.add(new_trial)
                db.commit()
                db.refresh(new_trial)
                saved_items.append(new_trial)
                newly_inserted += 1
            except Exception:
                db.rollback()
        else:
            saved_items.append(existing)

    if current_user and newly_inserted > 0:
        sync_manager.notify_user_sync(
            current_user.id,
            "trials_synced_live",
            {"inserted_count": newly_inserted, "query": q or condition or ""},
        )

    return saved_items or local_results

@router.get("/{trial_id}", response_model=TrialResponse)
def get_trial(trial_id: str, db: Session = Depends(get_db)):
    trial = None
    if trial_id.isdigit():
        trial = db.query(ClinicalTrial).filter(ClinicalTrial.id == int(trial_id)).first()
    if not trial:
        trial = db.query(ClinicalTrial).filter(ClinicalTrial.nct_id.ilike(trial_id)).first()
    if not trial:
        raise HTTPException(status_code=404, detail="Clinical trial not found")
    return trial

@router.get("/{trial_id}/related-drugs")
def get_trial_related_drugs(trial_id: str, db: Session = Depends(get_db)):
    trial = None
    if trial_id.isdigit():
        trial = db.query(ClinicalTrial).filter(ClinicalTrial.id == int(trial_id)).first()
    if not trial:
        trial = db.query(ClinicalTrial).filter(ClinicalTrial.nct_id.ilike(trial_id)).first()
    if not trial:
        raise HTTPException(status_code=404, detail="Clinical trial not found")

    intervention_str = (trial.intervention or "").lower()
    title_str = (trial.title or "").lower()
    drugs = db.query(Drug).all()

    related = [
        d for d in drugs
        if d.name.lower() in intervention_str or (d.generic_name and d.generic_name.lower() in intervention_str) or d.name.lower() in title_str
    ]

    return {"trial_id": trial_id, "nct_id": trial.nct_id, "related_drugs": related}

@router.post("/{trial_id}/save")
def save_trial(
    trial_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    trial = None
    if trial_id.isdigit():
        trial = db.query(ClinicalTrial).filter(ClinicalTrial.id == int(trial_id)).first()
    if not trial:
        trial = db.query(ClinicalTrial).filter(ClinicalTrial.nct_id.ilike(trial_id)).first()
    if not trial:
        raise HTTPException(status_code=404, detail="Clinical trial not found")

    existing = db.query(SavedItem).filter(
        SavedItem.user_id == current_user.id,
        SavedItem.item_type == "trial",
        SavedItem.item_id == trial.nct_id
    ).first()

    if existing:
        return {"status": "success", "message": "Trial is already saved in favorites.", "saved": True}

    saved = SavedItem(
        user_id=current_user.id,
        item_type="trial",
        item_id=trial.nct_id,
        item_title=trial.title,
        item_subtitle=f"{trial.phase} • {trial.sponsor}",
        metadata_json=f'{{"nct_id": "{trial.nct_id}", "status": "{trial.status}"}}'
    )
    db.add(saved)
    db.commit()
    sync_manager.notify_user_sync(
        current_user.id,
        "saved_items_updated",
        {"action": "saved", "item_type": "trial", "item_id": trial.nct_id},
    )
    return {"status": "success", "message": f"Trial {trial.nct_id} saved successfully.", "saved": True}
