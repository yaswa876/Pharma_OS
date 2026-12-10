from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel

class ChatMessageRequest(BaseModel):
    message: str
    conversation_id: Optional[int] = None

class SourceCitation(BaseModel):
    title: str
    source_type: str  # FDA, ClinicalTrials.gov, PubMed, RxNorm
    reference_id: Optional[str] = None
    url: Optional[str] = None

class ChatMessageResponse(BaseModel):
    id: int
    conversation_id: int
    role: str
    content: str
    sources: List[SourceCitation]
    created_at: datetime

class ConversationHistoryItem(BaseModel):
    id: int
    title: str
    created_at: datetime
    message_count: int
    last_message: Optional[str] = None
