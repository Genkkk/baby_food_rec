from datetime import date

from sqlalchemy import Date, ForeignKey, Integer
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class DailyQuotaUsage(Base):
    """Per-user per-day LLM call counter. Replaces COUNT(*) on credit_ledger.

    Composite PK (user_id, usage_date) → reserve is a single-row UPSERT, O(1),
    and the row lock serializes same-user concurrent requests (closes TOCTOU
    without the pg advisory lock).
    """
    __tablename__ = "daily_quota_usage"

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    usage_date: Mapped[date] = mapped_column(Date, primary_key=True)
    call_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
