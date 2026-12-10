# Import Base and all models here for Alembic and metadata reflection
from app.database.connection import Base
from app.models.user import User
from app.models.drug import Drug
from app.models.clinical_trial import ClinicalTrial
from app.models.biomarker import Biomarker
from app.models.regulatory import RegulatoryRecord
from app.models.saved_item import SavedItem
from app.models.report import Report
from app.models.conversation import AIConversation, AIMessage
from app.models.stratification import PatientCohort

__all__ = [
    "Base",
    "User",
    "Drug",
    "ClinicalTrial",
    "Biomarker",
    "RegulatoryRecord",
    "SavedItem",
    "Report",
    "AIConversation",
    "AIMessage",
    "PatientCohort",
]
