from collections import defaultdict
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database.connection import get_db
from app.models.drug import Drug
from app.models.clinical_trial import ClinicalTrial
from app.models.biomarker import Biomarker
from app.models.regulatory import RegulatoryRecord
from app.models.saved_item import SavedItem
from app.models.report import Report
from app.models.search_history import SearchHistory
from app.models.conversation import AIConversation
from app.models.molecule_analysis import MoleculeAnalysis
from app.models.user import User
from app.core.security import get_current_user
from app.schemas.analytics import (
    OverviewStats,
    KPICard,
    ChartDataPoint,
    ResearchActivityResponse,
    TherapeuticAreaResponse,
    TrialPhaseDistributionResponse,
    RegulatoryActivityResponse,
)

router = APIRouter(prefix="/analytics", tags=["Analytics & Intelligence Metrics"])


@router.get("/overview", response_model=OverviewStats)
def get_overview_statistics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    total_drugs = db.query(Drug).count()
    total_trials = db.query(ClinicalTrial).count()
    total_biomarkers = db.query(Biomarker).count()
    total_approvals = db.query(RegulatoryRecord).filter(RegulatoryRecord.event_type == "Approval").count()

    user_saved = db.query(SavedItem).filter(SavedItem.user_id == current_user.id).count()
    user_reports = db.query(Report).filter(Report.user_id == current_user.id).count()

    kpis = [
        KPICard(label="Total Drugs", value=total_drugs, change_percentage="DB Live", trend="neutral"),
        KPICard(label="Clinical Trials", value=total_trials, change_percentage="DB Live", trend="neutral"),
        KPICard(label="Biomarkers", value=total_biomarkers, change_percentage="DB Live", trend="neutral"),
        KPICard(label="Regulatory Approvals", value=total_approvals, change_percentage=f"{user_saved} saved / {user_reports} reports", trend="neutral"),
    ]

    return OverviewStats(
        total_drugs=total_drugs,
        total_trials=total_trials,
        total_biomarkers=total_biomarkers,
        total_fda_approvals=total_approvals,
        kpis=kpis,
    )


@router.get("/research-activity", response_model=ResearchActivityResponse)
def get_research_activity(
    timeframe: str = Query("30D"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Compute user-specific research activity strictly from real database events."""
    buckets = defaultdict(int)

    for row in db.query(SearchHistory.created_at).filter(SearchHistory.user_id == current_user.id).all():
        if row[0]:
            buckets[row[0].strftime("%b %d")] += 1
    for row in db.query(SavedItem.created_at).filter(SavedItem.user_id == current_user.id).all():
        if row[0]:
            buckets[row[0].strftime("%b %d")] += 1
    for row in db.query(Report.created_at).filter(Report.user_id == current_user.id).all():
        if row[0]:
            buckets[row[0].strftime("%b %d")] += 1
    for row in db.query(AIConversation.created_at).filter(AIConversation.user_id == current_user.id).all():
        if row[0]:
            buckets[row[0].strftime("%b %d")] += 1
    for row in db.query(MoleculeAnalysis.created_at).filter(MoleculeAnalysis.user_id == current_user.id).all():
        if row[0]:
            buckets[row[0].strftime("%b %d")] += 1

    series = [
        ChartDataPoint(label=day, value=float(count))
        for day, count in sorted(buckets.items())[-12:]
    ]
    return ResearchActivityResponse(timeframe=timeframe, series=series)


@router.get("/therapeutic-areas", response_model=TherapeuticAreaResponse)
def get_therapeutic_areas(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    drugs = db.query(Drug).all()
    if not drugs:
        return TherapeuticAreaResponse(areas=[])

    areas_map = {
        "Oncology": 0,
        "Immunology": 0,
        "Cardiovascular": 0,
        "Metabolic / Diabetes": 0,
        "Other / General": 0,
    }

    for d in drugs:
        text = f"{d.indication or ''} {d.drug_class or ''}".lower()
        if any(w in text for w in ["cancer", "melanoma", "nsclc", "carcinoma", "tumor", "oncology"]):
            areas_map["Oncology"] += 1
        elif any(w in text for w in ["immune", "immuno", "checkpoint", "arthritis"]):
            areas_map["Immunology"] += 1
        elif any(w in text for w in ["cardio", "heart", "coronary", "platelet", "hypertension"]):
            areas_map["Cardiovascular"] += 1
        elif any(w in text for w in ["diabetes", "metabolic", "glucose"]):
            areas_map["Metabolic / Diabetes"] += 1
        else:
            areas_map["Other / General"] += 1

    total = sum(areas_map.values())
    points = [
        ChartDataPoint(label=k, value=float(v), secondary_value=round((v / total) * 100, 1))
        for k, v in areas_map.items()
        if v > 0
    ]
    points.sort(key=lambda x: x.value, reverse=True)
    return TherapeuticAreaResponse(areas=points)


@router.get("/trial-phases", response_model=TrialPhaseDistributionResponse)
def get_trial_phase_distribution(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    phases = db.query(ClinicalTrial.phase, func.count(ClinicalTrial.id)).group_by(ClinicalTrial.phase).all()
    points = [
        ChartDataPoint(label=(phase_name or "Unspecified"), value=float(count))
        for phase_name, count in phases
    ]
    return TrialPhaseDistributionResponse(phases=points)


@router.get("/regulatory-activity", response_model=RegulatoryActivityResponse)
def get_regulatory_activity(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    recs = db.query(RegulatoryRecord).all()
    year_map = {}
    for r in recs:
        if r.event_date:
            yr = r.event_date.split("-")[0]
            if len(yr) == 4 and yr.isdigit():
                year_map[yr] = year_map.get(yr, 0) + 1

    points = [ChartDataPoint(label=k, value=float(v)) for k, v in sorted(year_map.items())]
    return RegulatoryActivityResponse(years=points)
