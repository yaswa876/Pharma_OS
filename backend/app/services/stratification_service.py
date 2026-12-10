from typing import List
from sqlalchemy.orm import Session
from app.schemas.stratification import (
    StratificationCriteria,
    StratificationResponse,
    CohortSummary,
    MatchingTrial,
    TargetedTherapy,
)
from app.models.clinical_trial import ClinicalTrial
from app.models.drug import Drug


class StratificationService:
    def generate_cohort(self, criteria: StratificationCriteria, db: Session) -> StratificationResponse:
        disease = criteria.disease.strip()
        biomarker = (criteria.biomarker_status or "").strip()
        mutation = (criteria.genetic_mutation or "").strip()
        stage = (criteria.disease_stage or "").strip()

        cohort_title = disease
        if biomarker:
            cohort_title += f" [{biomarker}]"
        if mutation:
            cohort_title += f" with {mutation}"
        if stage:
            cohort_title += f" ({stage})"

        # Match strictly against real ClinicalTrial records in DB
        trials = db.query(ClinicalTrial).all()
        matching_trials: List[MatchingTrial] = []
        for t in trials:
            cond = (t.condition or "").lower()
            title = (t.title or "").lower()
            condition_match = bool(disease and (disease.lower() in cond or (cond and cond in disease.lower())))
            title_match = any(term.lower() in title for term in [disease, biomarker, mutation] if term)
            if condition_match or title_match:
                matching_trials.append(
                    MatchingTrial(
                        nct_id=t.nct_id,
                        title=t.title,
                        phase=t.phase or "Unspecified",
                        status=t.status or "UNKNOWN",
                        condition=t.condition or disease,
                        match_rationale=f"Matched from database clinical trial record ({t.nct_id}).",
                    )
                )
            if len(matching_trials) >= 6:
                break

        # Match strictly against real Drug records in DB
        drugs = db.query(Drug).all()
        targeted_therapies: List[TargetedTherapy] = []
        for d in drugs:
            mech = (d.mechanism or "").lower()
            ind = (d.indication or "").lower()
            if biomarker and biomarker.lower() in mech:
                targeted_therapies.append(
                    TargetedTherapy(
                        drug_name=d.name,
                        drug_class=d.drug_class or "Compound",
                        status=d.approval_status or "Unspecified",
                        evidence_level=d.source or "Database Record",
                    )
                )
            elif disease and disease.lower() in ind:
                targeted_therapies.append(
                    TargetedTherapy(
                        drug_name=d.name,
                        drug_class=d.drug_class or "Compound",
                        status=d.approval_status or "Unspecified",
                        evidence_level=d.source or "Database Record",
                    )
                )
            if len(targeted_therapies) >= 6:
                break

        total_enrollment = sum((t.enrollment or 0) for t in trials if any(m.nct_id == t.nct_id for m in matching_trials))

        summary = CohortSummary(
            cohort_name=cohort_title,
            total_estimated_prevalence=(
                f"{total_enrollment} enrolled across {len(matching_trials)} matched database trial(s)"
                if matching_trials
                else "No matched trial enrollment data in database yet"
            ),
            prevalence_percentage=f"{len(matching_trials)} trials / {len(targeted_therapies)} therapies matched",
            confidence_tier="Database-Derived Cohort Match",
            data_source_note="Computed strictly from stored PharmaOS clinical trial and drug records. No fabricated prevalence estimates.",
        )

        rationale = (
            f"Cohort query for {cohort_title} matched {len(matching_trials)} clinical trial(s) and "
            f"{len(targeted_therapies)} therapeutic compound(s) currently stored in the PharmaOS database."
        )

        references = [f"ClinicalTrials.gov — {m.nct_id}" for m in matching_trials]

        disclaimer = (
            "NOTICE: Cohort results reflect only records stored in the PharmaOS database and are intended strictly "
            "for biomedical research planning, not clinical treatment decisions."
        )

        return StratificationResponse(
            cohort_name=cohort_title,
            selected_criteria=criteria,
            summary=summary,
            matching_trials=matching_trials,
            targeted_therapies=targeted_therapies,
            scientific_rationale=rationale,
            references=references,
            disclaimer=disclaimer,
        )


stratification_service = StratificationService()
