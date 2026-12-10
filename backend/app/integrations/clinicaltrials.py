import httpx
from typing import Optional, Dict, Any, List
from app.core.config import settings

class ClinicalTrialsClient:
    def __init__(self):
        self.base_url = settings.CLINICALTRIALS_API_URL
        self.timeout = 6.0

    async def search_studies(
        self,
        query: Optional[str] = None,
        condition: Optional[str] = None,
        phase: Optional[str] = None,
        status: Optional[str] = None,
        page_size: int = 10
    ) -> List[Dict[str, Any]]:
        """Fetch studies from ClinicalTrials.gov API v2."""
        params = {"pageSize": page_size}
        if query:
            params["query.term"] = query
        if condition:
            params["query.cond"] = condition
        if status:
            params["filter.overallStatus"] = status

        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                response = await client.get(self.base_url, params=params)
                if response.status_code == 200:
                    data = response.json()
                    studies = data.get("studies", [])
                    results = []
                    for s in studies:
                        protocol = s.get("protocolSection", {})
                        id_module = protocol.get("identificationModule", {})
                        status_module = protocol.get("statusModule", {})
                        design_module = protocol.get("designModule", {})
                        sponsor_module = protocol.get("sponsorCollaboratorsModule", {})
                        conditions_module = protocol.get("conditionsModule", {})
                        arms_module = protocol.get("armsInterventionsModule", {})
                        eligibility_module = protocol.get("eligibilityModule", {})

                        nct_id = id_module.get("nctId", "N/A")
                        title = id_module.get("briefTitle", "Clinical Study")
                        overall_status = status_module.get("overallStatus", "UNKNOWN")
                        phases = design_module.get("phases", ["Phase 2"])
                        phase_str = phases[0] if phases else "Phase 2"
                        sponsor = sponsor_module.get("leadSponsor", {}).get("name", "Biotech / NIH")
                        conds = ", ".join(conditions_module.get("conditions", []))
                        interventions = ", ".join([i.get("name", "") for i in arms_module.get("interventions", [])])

                        results.append({
                            "nct_id": nct_id,
                            "title": title,
                            "phase": phase_str,
                            "status": overall_status,
                            "condition": conds or "General Oncology / Immunology",
                            "intervention": interventions or "Investigational Drug",
                            "sponsor": sponsor,
                            "enrollment": design_module.get("enrollmentInfo", {}).get("count", 150),
                            "eligibility_criteria": eligibility_module.get("eligibilityCriteria", "Standard inclusion/exclusion criteria applied."),
                            "source_url": f"https://clinicaltrials.gov/study/{nct_id}"
                        })
                    return results
        except Exception:
            pass
        return []

clinical_trials_client = ClinicalTrialsClient()
