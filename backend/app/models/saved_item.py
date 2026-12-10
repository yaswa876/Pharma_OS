from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, UniqueConstraint
from sqlalchemy.orm import relationship
from app.database.connection import Base

class SavedItem(Base):
    __tablename__ = "saved_items"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    item_type = Column(String(50), nullable=False, index=True)  # drug, trial, biomarker, regulatory, report
    item_id = Column(String(100), nullable=False)
    item_title = Column(String(255), nullable=False)
    item_subtitle = Column(String(255), nullable=True)
    metadata_json = Column(Text, nullable=True)  # JSON-encoded extra details
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        UniqueConstraint('user_id', 'item_type', 'item_id', name='uq_user_item'),
    )

    user = relationship("User", back_populates="saved_items")
