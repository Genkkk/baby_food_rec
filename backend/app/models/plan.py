from datetime import date, datetime

from sqlalchemy import (
    Date,
    DateTime,
    Enum,
    ForeignKey,
    JSON,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.models.enums import FeedbackRating, FeedbackStatus


class DailyPlan(Base):
    __tablename__ = "daily_plans"
    __table_args__ = (
        UniqueConstraint("baby_id", "date", name="uq_daily_plans_baby_date"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    baby_id: Mapped[int] = mapped_column(
        ForeignKey("babies.id", ondelete="CASCADE"), index=True
    )
    date: Mapped[date] = mapped_column(Date, index=True)
    meals: Mapped[dict] = mapped_column(JSON, default=dict)
    llm_explanation: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class MealFeedback(Base):
    __tablename__ = "meal_feedback"

    id: Mapped[int] = mapped_column(primary_key=True)
    baby_id: Mapped[int] = mapped_column(
        ForeignKey("babies.id", ondelete="CASCADE"), index=True
    )
    recipe_id: Mapped[int] = mapped_column(
        ForeignKey("recipes.id", ondelete="CASCADE"), index=True
    )
    daily_plan_id: Mapped[int | None] = mapped_column(
        ForeignKey("daily_plans.id", ondelete="SET NULL")
    )
    date: Mapped[date] = mapped_column(Date, index=True)
    status: Mapped[FeedbackStatus] = mapped_column(
        Enum(FeedbackStatus), index=True
    )
    rating: Mapped[FeedbackRating | None] = mapped_column(Enum(FeedbackRating))
    note: Mapped[str | None] = mapped_column(String(512))
