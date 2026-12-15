import httpx
from typing import Optional, Dict, Any, List
from app.core.config import settings

class OpenFDAClient:
    def __init__(self):
        self.base_url = settings.OPENFDA_API_URL
        self.timeout = 5.0

    async def search_drug_label(self, drug_name: str) -> Optional[Dict[str, Any]]:
        """Search FDA drug labels for indications, warnings, dosage, mechanism."""
        query = f'openfda.brand_name:"{drug_name}"+openfda.generic_name:"{drug_name}"'
        url = f"{self.base_url}/label.json?search={query}&limit=1"
        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                response = await client.get(url)
                if response.status_code == 200:
                    data = response.json()
                    results = data.get("results", [])
                    if results:
                        record = results[0]
                        openfda_info = record.get("openfda", {})
                        return {
                            "brand_name": openfda_info.get("brand_name", [drug_name])[0] if openfda_info.get("brand_name") else drug_name,
                            "generic_name": openfda_info.get("generic_name", [""])[0] if openfda_info.get("generic_name") else "",
                            "manufacturer_name": openfda_info.get("manufacturer_name", [""])[0] if openfda_info.get("manufacturer_name") else "",
                            "indications_and_usage": record.get("indications_and_usage", [""])[0] if record.get("indications_and_usage") else "",
                            "mechanism_of_action": record.get("mechanism_of_action", [""])[0] if record.get("mechanism_of_action") else "",
                            "dosage_and_administration": record.get("dosage_and_administration", [""])[0] if record.get("dosage_and_administration") else "",
                            "adverse_reactions": record.get("adverse_reactions", [""])[0] if record.get("adverse_reactions") else "",
                            "contraindications": record.get("contraindications", [""])[0] if record.get("contraindications") else "",
                            "drug_interactions": record.get("drug_interactions", [""])[0] if record.get("drug_interactions") else "",
                            "source": "FDA Official Drug Label API"
                        }
        except Exception as e:
            # Non-blocking graceful catch
            pass
        return None

    async def search_drugs_by_indication(self, condition: str, limit: int = 3) -> List[Dict[str, Any]]:
        """Search FDA drug labels by clinical indication (e.g., 'rheumatoid', 'hypertension', 'asthma')."""
        clean = condition.strip().replace('"', "")
        if not clean:
            return []
        url = f"{self.base_url}/label.json"
        params = {"search": f'indications_and_usage:"{clean}"', "limit": limit}
        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                response = await client.get(url, params=params)
                if response.status_code == 200:
                    data = response.json()
                    hits: List[Dict[str, Any]] = []
                    seen = set()
                    for record in data.get("results", []):
                        openfda_info = record.get("openfda", {})
                        brand = openfda_info.get("brand_name", [""])[0] if openfda_info.get("brand_name") else ""
                        generic = openfda_info.get("generic_name", [""])[0] if openfda_info.get("generic_name") else ""
                        label_name = brand or generic
                        if not label_name or label_name.lower() in seen:
                            continue
                        seen.add(label_name.lower())
                        hits.append({
                            "brand_name": brand or generic,
                            "generic_name": generic,
                            "manufacturer_name": openfda_info.get("manufacturer_name", [""])[0] if openfda_info.get("manufacturer_name") else "",
                            "indications_and_usage": record.get("indications_and_usage", [""])[0] if record.get("indications_and_usage") else "",
                            "adverse_reactions": record.get("adverse_reactions", [""])[0] if record.get("adverse_reactions") else "",
                            "source": "FDA Official Drug Label API",
                        })
                    return hits
        except Exception:
            pass
        return []

    async def get_adverse_events_count(self, drug_name: str) -> int:
        """Fetch adverse events count reported in OpenFDA FAERS database."""
        url = f"{self.base_url}/event.json?search=patient.drug.openfda.brand_name:{drug_name}&count=receivedate"
        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                res = await client.get(url)
                if res.status_code == 200:
                    data = res.json()
                    results = data.get("results", [])
                    return sum(item.get("count", 0) for item in results)
        except Exception:
            pass
        return 0

openfda_client = OpenFDAClient()
