import httpx
import xml.etree.ElementTree as ET
from typing import Optional, Dict, Any, List
from app.core.config import settings

class PubMedClient:
    def __init__(self):
        self.base_url = settings.PUBMED_API_URL
        self.timeout = 5.0

    async def search_publications(self, query: str, max_results: int = 5) -> List[Dict[str, Any]]:
        """Search PubMed articles using NCBI E-utilities."""
        esearch_url = f"{self.base_url}/esearch.fcgi"
        esummary_url = f"{self.base_url}/esummary.fcgi"

        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                search_res = await client.get(
                    esearch_url,
                    params={
                        "db": "pubmed",
                        "term": f"{query}[Title/Abstract]",
                        "retmode": "json",
                        "retmax": max_results,
                        "sort": "pub_date"
                    }
                )
                if search_res.status_code == 200:
                    id_list = search_res.json().get("esearchresult", {}).get("idlist", [])
                    if not id_list:
                        return []

                    summary_res = await client.get(
                        esummary_url,
                        params={
                            "db": "pubmed",
                            "id": ",".join(id_list),
                            "retmode": "json"
                        }
                    )
                    if summary_res.status_code == 200:
                        records = summary_res.json().get("result", {})
                        items = []
                        for pmid in id_list:
                            rec = records.get(pmid)
                            if rec:
                                authors = [a.get("name") for a in rec.get("authors", []) if a.get("name")]
                                items.append({
                                    "pmid": pmid,
                                    "title": rec.get("title", "Biomedical Research Study"),
                                    "journal": rec.get("fulljournalname", rec.get("source", "PubMed Central")),
                                    "pub_date": rec.get("pubdate", "2024"),
                                    "authors": ", ".join(authors[:3]) + (" et al." if len(authors) > 3 else ""),
                                    "doi": rec.get("articleids", [{}])[0].get("value", "") if rec.get("articleids") else "",
                                    "url": f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/"
                                })
                        return items
        except Exception:
            pass
        return []

pubmed_client = PubMedClient()
