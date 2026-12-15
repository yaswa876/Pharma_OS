import re
from typing import Dict, Any, List, Optional
from openai import AsyncOpenAI
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.core.config import settings
from app.schemas.assistant import SourceCitation
from app.models.drug import Drug
from app.models.clinical_trial import ClinicalTrial
from app.models.biomarker import Biomarker
from app.models.regulatory import RegulatoryRecord
from app.integrations.pubmed import pubmed_client
from app.integrations.clinicaltrials import clinical_trials_client
from app.integrations.openfda import openfda_client

SYSTEM_PROMPT = """You are PharmaOS AI, a specialized pharmaceutical research intelligence assistant designed for pharmaceutical researchers, oncologists, medicinal chemists, and regulatory analysts.

Guidelines:
1. Provide objective, rigorously scientific summaries based strictly on verified pharmacological evidence.
2. Never invent citations, trial identifiers, drug safety metrics, or clinical outcomes.
3. Clearly identify the source of any research information.
4. Emphasize that outputs are for biomedical research intelligence only, not clinical diagnosis or individual treatment decisions."""

STOP_WORDS = {
    "a", "an", "and", "any", "are", "about", "as", "at", "be", "best", "by",
    "can", "clinical", "common", "compare", "could", "describe", "detail", "details",
    "disease", "do", "does", "drug", "drugs", "effects", "explain", "find", "for",
    "from", "give", "good", "help", "how", "i", "in", "info", "information", "is",
    "it", "list", "me", "medication", "medications", "medicine", "medicines", "my",
    "of", "on", "or", "patient", "patients", "please", "provide", "recommend",
    "regulatory", "search", "show", "side", "significance", "some", "studies",
    "study", "suggest", "summarize", "summary", "tell", "that", "the", "their",
    "therapies", "therapy", "this", "to", "treat", "treatment", "treatments",
    "trial", "trials", "update", "updates", "used", "using", "what", "which",
    "with", "work", "works", "would", "you",
}


def _extract_biomedical_keywords(query: str) -> List[str]:
    tokens = re.findall(r"[A-Za-z0-9\-]+", query)
    keywords: List[str] = []
    seen = set()
    for tok in tokens:
        low = tok.lower().strip("-")
        if len(low) < 2 or low in STOP_WORDS or low in seen:
            continue
        seen.add(low)
        keywords.append(tok.strip("-"))
    return keywords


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

        # 2. Extract biomedical keywords so natural-language questions match DB & live APIs
        keywords = _extract_biomedical_keywords(clean_query)
        search_phrase = " ".join(keywords) if keywords else clean_query
        primary_terms = keywords[:4] if keywords else [clean_query]

        sections: List[str] = []
        sources: List[SourceCitation] = []

        if db is not None:
            drug_filters = []
            trial_filters = []
            bio_filters = []
            reg_filters = []
            for kw in primary_terms:
                t = f"%{kw}%"
                drug_filters.extend([
                    Drug.name.ilike(t),
                    Drug.generic_name.ilike(t),
                    Drug.brand_name.ilike(t),
                    Drug.indication.ilike(t),
                    Drug.drug_class.ilike(t),
                    Drug.mechanism.ilike(t),
                ])
                trial_filters.extend([
                    ClinicalTrial.nct_id.ilike(t),
                    ClinicalTrial.title.ilike(t),
                    ClinicalTrial.condition.ilike(t),
                    ClinicalTrial.intervention.ilike(t),
                ])
                bio_filters.extend([
                    Biomarker.gene_symbol.ilike(t),
                    Biomarker.name.ilike(t),
                    Biomarker.associated_disease.ilike(t),
                ])
                reg_filters.extend([
                    RegulatoryRecord.drug_name.ilike(t),
                    RegulatoryRecord.description.ilike(t),
                ])

            matched_drugs = db.query(Drug).filter(or_(*drug_filters)).limit(4).all()
            if matched_drugs:
                lines = ["**Matched Database Drug Records:**"]
                for d in matched_drugs:
                    detail = d.side_effects if "side effect" in clean_query.lower() and d.side_effects else (d.indication or d.mechanism or "See drug dossier.")
                    lines.append(f"- **{d.name}** ({d.drug_class or 'Compound'}): {detail[:260]}")
                    sources.append(SourceCitation(title=f"PharmaOS DB — {d.name}", source_type=d.source or "Database", reference_id=f"drug:{d.id}"))
                sections.append("\n".join(lines))

            matched_trials = db.query(ClinicalTrial).filter(or_(*trial_filters)).limit(3).all()
            if matched_trials:
                lines = ["**Matched Database Clinical Trials:**"]
                for t in matched_trials:
                    lines.append(f"- **{t.nct_id}** ({t.phase}, {t.status}): {t.title}")
                    sources.append(SourceCitation(title=t.title, source_type="ClinicalTrials.gov", reference_id=t.nct_id, url=t.source_url))
                sections.append("\n".join(lines))

            matched_bio = db.query(Biomarker).filter(or_(*bio_filters)).limit(3).all()
            if matched_bio:
                lines = ["**Matched Biomarkers:**"]
                for b in matched_bio:
                    lines.append(f"- **{b.gene_symbol}** ({b.evidence_level}): {b.clinical_significance or b.description}")
                    sources.append(SourceCitation(title=f"{b.gene_symbol} — {b.name}", source_type=b.source or "Database", reference_id=b.gene_symbol))
                sections.append("\n".join(lines))

            if any(w in clean_query.lower() for w in ["regulatory", "fda", "ema", "approval", "warning", "recall"]):
                matched_reg = db.query(RegulatoryRecord).filter(or_(*reg_filters)).limit(3).all()
                if matched_reg:
                    lines = ["**Regulatory Updates:**"]
                    for r in matched_reg:
                        lines.append(f"- **{r.agency} ({r.event_date})** — {r.drug_name}: {r.event_type} — {r.description}")
                        sources.append(SourceCitation(title=f"{r.agency} {r.event_type} — {r.drug_name}", source_type=r.agency, reference_id=str(r.id)))
                    sections.append("\n".join(lines))

        # 3. Query live OpenFDA (by drug name AND by clinical indication)
        fda_indication_hits = await openfda_client.search_drugs_by_indication(search_phrase, limit=3)
        if fda_indication_hits:
            lines = [f"**Live OpenFDA Approved Drugs for \"{search_phrase}\":**"]
            for h in fda_indication_hits:
                generic_part = f" ({h['generic_name']})" if h.get("generic_name") and h["generic_name"].lower() != h["brand_name"].lower() else ""
                ind_preview = (h.get("indications_and_usage") or "FDA-approved drug label.")[:240].strip()
                lines.append(f"- **{h['brand_name']}**{generic_part}: {ind_preview}")
                sources.append(SourceCitation(title=f"OpenFDA Label — {h['brand_name']}", source_type="OpenFDA", url="https://api.fda.gov/drug/label.json"))
            sections.append("\n".join(lines))
        else:
            for kw in primary_terms[:2]:
                fda_hit = await openfda_client.search_drug_label(kw)
                if fda_hit:
                    sections.append(
                        f"**OpenFDA Drug Label ({fda_hit.get('brand_name') or kw}):**\n"
                        f"{(fda_hit.get('indications_and_usage') or fda_hit.get('mechanism_of_action') or 'Label record retrieved from OpenFDA.')[:400]}"
                    )
                    sources.append(SourceCitation(title=f"OpenFDA Label — {fda_hit.get('brand_name') or kw}", source_type="OpenFDA", url="https://api.fda.gov/drug/label.json"))
                    break

        # 4. Query live ClinicalTrials.gov v2 using the cleaned biomedical phrase
        live_trials = await clinical_trials_client.search_studies(query=search_phrase, page_size=3)
        if live_trials:
            lines = ["**Live ClinicalTrials.gov Matches:**"]
            for lt in live_trials:
                lines.append(f"- **{lt['nct_id']}** ({lt['phase']}, {lt['status']}): {lt['title']}")
                sources.append(SourceCitation(title=lt["title"], source_type="ClinicalTrials.gov", reference_id=lt["nct_id"], url=lt["source_url"]))
            sections.append("\n".join(lines))

        # 5. Query live PubMed for peer-reviewed literature using the cleaned phrase
        pubmed_hits = await pubmed_client.search_publications(search_phrase, max_results=3)
        if pubmed_hits:
            lines = ["**Live PubMed Literature Matches:**"]
            for p in pubmed_hits:
                lines.append(f"- {p['title']} ({p['journal']}, {p['pub_date']}) — PMID: {p['pmid']}")
                sources.append(SourceCitation(title=p["title"], source_type="PubMed", reference_id=f"PMID:{p['pmid']}", url=p["url"]))
            sections.append("\n".join(lines))

        if not sections:
            return {
                "content": (
                    f'No verified records were found in the local database or live public APIs for "{clean_query}". '
                    "Try including a specific drug name, condition, or gene symbol (e.g., \"rheumatoid arthritis\", \"metformin\", \"EGFR\"), "
                    "or configure OPENAI_API_KEY in backend/.env for open-ended LLM synthesis."
                ),
                "sources": [],
            }

        return {
            "content": "\n\n".join(sections),
            "sources": sources,
        }


ai_service = AIService()
