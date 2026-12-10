import json
from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database.connection import get_db
from app.models.stratification import PatientCohort
from app.models.user import User
from app.schemas.stratification import StratificationCriteria, StratificationResponse, CohortHistoryItem
from app.services.stratification_service import stratification_service
from app.core.security import get_current_user
from app.services.sync_manager import sync_manager

router = APIRouter(prefix="/stratification", tags=["Patient Stratification Engine"])


@router.post("/generate", response_model=StratificationResponse)
def generate_patient_cohort(
    criteria: StratificationCriteria,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    result = stratification_service.generate_cohort(criteria, db)

    cohort_record = PatientCohort(
        user_id=current_user.id,
        cohort_name=result.cohort_name,
        criteria=criteria.model_dump_json(),
        results=result.model_dump_json(),
    )
    db.add(cohort_record)
    db.commit()
    db.refresh(cohort_record)
    result.id = cohort_record.id
    sync_manager.notify_user_sync(current_user.id, "cohorts_updated", {"cohort_id": cohort_record.id})
    return result


@router.get("/history", response_model=List[CohortHistoryItem])
def get_cohort_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    records = (
        db.query(PatientCohort)
        .filter(PatientCohort.user_id == current_user.id)
        .order_by(PatientCohort.created_at.desc())
        .all()
    )
    history = []
    for r in records:
        history.append(CohortHistoryItem(
            id=r.id,
            cohort_name=r.cohort_name,
            criteria=json.loads(r.criteria) if r.criteria else {},
            results=json.loads(r.results) if r.results else {},
            created_at=r.created_at,
        ))
    return history
