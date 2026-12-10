from typing import Dict, Any, List, Optional
from openai import AsyncOpenAI
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.core.config import settings
from app.schemas.assistant import SourceCitation
from app.models.drug import Drug
from app.models.clinical_trial import ClinicalTrial
from app.models.biomarker import Biomarker
from app.integrations.pubmed import pubmed_client
from app.integrations.clinicaltrials import clinical_trials_client
from app.integrations.openfda import openfda_client

SYSTEM_PROMPT = """You are PharmaOS AI, a specialized pharmaceutical research intelligence assistant designed for pharmaceutical researchers, oncologists, medicinal chemists, and regulatory analysts.

Guidelines:
1. Provide objective, rigorously scientific summaries based strictly on verified pharmacological evidence.
2. Never invent citations, trial identifiers, drug safety metrics, or clinical outcomes.
3. Clearly identify the source of any research information.
4. Emphasize that outputs are for biomedical research intelligence only, not clinical diagnosis or individual treatment decisions."""


class AIService:
    def __init__(self):
        self.api_key = settings.OPENAI_API_KEY
        self.client = AsyncOpenAI(api_key=self.api_key) if self.api_key else None

    async def generate_response(
        self,
        query: str,
        conversation_history: List[Dict[str, str]] = None,
        db: Optional[Session] = None,
    ) -> Dict[str, Any]:
        """Generate grounded research response from OpenAI (if configured) or real DB & public biomedical APIs."""
        clean_query = query.strip()

        # 1. If OpenAI API key is configured, invoke OpenAI directly
        if self.client:
            try:
                messages = [{"role": "system", "content": SYSTEM_PROMPT}]
                if conversation_history:
                    for msg in conversation_history[-6:]:
                        messages.append({"role": msg.get("role", "user"), "content": msg.get("content", "")})
                messages.append({"role": "user", "content": clean_query})

                response = await self.client.chat.completions.create(
                    model=settings.OPENAI_MODEL,
                    messages=messages,
                    temperature=0.2,
                    max_tokens=1000,
                )
                raw_text = response.choices[0].message.content or ""
                return {
                    "content": raw_text,
                    "sources": [
                        SourceCitation(
                            title=f"OpenAI ({settings.OPENAI_MODEL})",
                            source_type="AI Model",
                            reference_id=settings.OPENAI_MODEL,
                        )
                    ],
                }
            except Exception:
                pass

        # 2. Otherwise query real database records and live public research APIs (no fabricated responses)
        sections: List[str] = []
        sources: List[SourceCitation] = []
        term = f"%{clean_query}%"

        if db is not None:
            matched_drugs = (
                db.query(Drug)
                .filter(or_(Drug.name.ilike(term), Drug.generic_name.ilike(term), Drug.indication.ilike(term)))
                .limit(3)
                .all()
            )
            if matched_drugs:
                lines = ["**Matched Database Drug Records:**"]
                for d in matched_drugs:
                    lines.append(f"- **{d.name}** ({d.drug_class or 'Compound'}): {d.indication or d.mechanism or 'See drug dossier.'}")
                    sources.append(SourceCitation(title=f"PharmaOS DB — {d.name}", source_type=d.source or "Database", reference_id=f"drug:{d.id}"))
                sections.append("\n".join(lines))

            matched_trials = (
                db.query(ClinicalTrial)
                .filter(or_(ClinicalTrial.nct_id.ilike(term), ClinicalTrial.title.ilike(term), ClinicalTrial.condition.ilike(term)))
                .limit(3)
                .all()
            )
            if matched_trials:
                lines = ["**Matched Clinical Trials:**"]
                for t in matched_trials:
                    lines.append(f"- **{t.nct_id}** ({t.phase}, {t.status}): {t.title}")
                    sources.append(SourceCitation(title=t.title, source_type="ClinicalTrials.gov", reference_id=t.nct_id, url=t.source_url))
                sections.append("\n".join(lines))

            matched_bio = (
                db.query(Biomarker)
                .filter(or_(Biomarker.gene_symbol.ilike(term), Biomarker.name.ilike(term)))
                .limit(3)
                .all()
            )
            if matched_bio:
                lines = ["**Matched Biomarkers:**"]
                for b in matched_bio:
                    lines.append(f"- **{b.gene_symbol}** ({b.evidence_level}): {b.clinical_significance or b.description}")
                    sources.append(SourceCitation(title=f"{b.gene_symbol} — {b.name}", source_type=b.source or "Database", reference_id=b.gene_symbol))
                sections.append("\n".join(lines))

        # Query live PubMed & OpenFDA for verified external literature
        pubmed_hits = await pubmed_client.search_publications(clean_query, max_results=3)
        if pubmed_hits:
            lines = ["**Live PubMed Literature Matches:**"]
            for p in pubmed_hits:
                lines.append(f"- {p['title']} ({p['journal']}, {p['pub_date']}) — PMID: {p['pmid']}")
                sources.append(SourceCitation(title=p["title"], source_type="PubMed", reference_id=f"PMID:{p['pmid']}", url=p["url"]))
            sections.append("\n".join(lines))

        if not sections:
            fda_hit = await openfda_client.search_drug_label(clean_query)
            if fda_hit:
                sections.append(
                    f"**OpenFDA Drug Label ({fda_hit.get('brand_name') or clean_query}):**\n"
                    f"{(fda_hit.get('indications_and_usage') or fda_hit.get('mechanism_of_action') or 'Label record retrieved from OpenFDA.')[:500]}"
                )
                sources.append(SourceCitation(title=f"OpenFDA Label — {fda_hit.get('brand_name') or clean_query}", source_type="OpenFDA", url="https://api.fda.gov/drug/label.json"))

        if not sections:
            live_trials = await clinical_trials_client.search_studies(query=clean_query, page_size=2)
            if live_trials:
                lines = ["**Live ClinicalTrials.gov Matches:**"]
                for lt in live_trials:
                    lines.append(f"- **{lt['nct_id']}** ({lt['phase']}, {lt['status']}): {lt['title']}")
                    sources.append(SourceCitation(title=lt["title"], source_type="ClinicalTrials.gov", reference_id=lt["nct_id"], url=lt["source_url"]))
                sections.append("\n".join(lines))

        if not sections:
            return {
                "content": (
                    f'No verified records were found in the local database or live public APIs for "{clean_query}". '
                    "To enable conversational LLM synthesis, configure OPENAI_API_KEY in backend/.env."
                ),
                "sources": [],
            }

        return {
            "content": "\n\n".join(sections),
            "sources": sources,
        }


ai_service = AIService()
