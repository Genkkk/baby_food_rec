from datetime import date, datetime

from sqlalchemy import (
    Date,
    DateTime,
    Enum,
    Float,
    ForeignKey,
    String,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.models.enums import (
    AllergenType,
    PreferenceSentiment,
    PreferenceTargetType,
    TriedStatus,
)


class BabyAllergen(Base):
    __tablename__ = "baby_allergens"

    baby_id: Mapped[int] = mapped_column(
        ForeignKey("babies.id", ondelete="CASCADE"), primary_key=True
    )
    ingredient_or_group: Mapped[str] = mapped_column(String(64), primary_key=True)
    type: Mapped[AllergenType] = mapped_column(
        Enum(AllergenType), default=AllergenType.avoidance, index=True
    )
    severity: Mapped[str | None] = mapped_column(String(32))
    note: Mapped[str | None] = mapped_column(String(256))


class BabyPreference(Base):
    __tablename__ = "baby_preferences"

    id: Mapped[int] = mapped_column(primary_key=True)
    baby_id: Mapped[int] = mapped_column(
        ForeignKey("babies.id", ondelete="CASCADE"), index=True
    )
    target: Mapped[str] = mapped_column(String(128))
    target_type: Mapped[PreferenceTargetType] = mapped_column(
        Enum(PreferenceTargetType)
    )
    sentiment: Mapped[PreferenceSentiment] = mapped_column(
        Enum(PreferenceSentiment), index=True
    )
    score: Mapped[float] = mapped_column(Float, default=0.0)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class BabyTriedIngredient(Base):
    __tablename__ = "baby_tried_ingredients"

    baby_id: Mapped[int] = mapped_column(
        ForeignKey("babies.id", ondelete="CASCADE"), primary_key=True
    )
    ingredient_id: Mapped[int] = mapped_column(
        ForeignKey("ingredients.id", ondelete="CASCADE"), primary_key=True
    )
    first_tried_date: Mapped[date] = mapped_column(Date)
    status: Mapped[TriedStatus] = mapped_column(
        Enum(TriedStatus), default=TriedStatus.observing_3d, index=True
    )
