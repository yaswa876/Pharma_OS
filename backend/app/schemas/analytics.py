from typing import List, Dict, Any
from pydantic import BaseModel

class KPICard(BaseModel):
    label: str
    value: int
    change_percentage: str
    trend: str  # up, down, stable

class OverviewStats(BaseModel):
    total_drugs: int
    total_trials: int
    total_biomarkers: int
    total_fda_approvals: int
    kpis: List[KPICard]

class ChartDataPoint(BaseModel):
    label: str
    value: float
    secondary_value: float = 0.0

class ResearchActivityResponse(BaseModel):
    timeframe: str
    series: List[ChartDataPoint]

class TherapeuticAreaResponse(BaseModel):
    areas: List[ChartDataPoint]

class TrialPhaseDistributionResponse(BaseModel):
    phases: List[ChartDataPoint]

class RegulatoryActivityResponse(BaseModel):
    years: List[ChartDataPoint]
