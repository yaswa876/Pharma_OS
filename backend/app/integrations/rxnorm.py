import httpx
from typing import Optional, Dict, Any, List
from app.core.config import settings

class RxNormClient:
    def __init__(self):
        self.base_url = settings.RXNORM_API_URL
        self.timeout = 5.0

    async def get_drug_rxcui(self, drug_name: str) -> Optional[Dict[str, Any]]:
        """Look up RxCUI (unique identifier) for a drug term."""
        url = f"{self.base_url}/rxcui.json"
        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                res = await client.get(url, params={"name": drug_name})
                if res.status_code == 200:
                    data = res.json()
                    id_group = data.get("idGroup", {})
                    rxnorm_ids = id_group.get("rxnormId", [])
                    if rxnorm_ids:
                        return {
                            "rxcui": rxnorm_ids[0],
                            "name": drug_name,
                            "source": "NLM RxNorm"
                        }
        except Exception:
            pass
        return None

rxnorm_client = RxNormClient()
