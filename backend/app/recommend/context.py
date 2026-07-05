from dataclasses import dataclass
from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.domain.age import age_months as _age_months
from app.models.account import Baby
from app.models.enums import AllergenType, PreferenceSentiment, TriedStatus
from app.models.plan import MealFeedback
from app.models.profile import BabyAllergen, BabyPreference, BabyTriedIngredient
from app.rules.context import BabyContext


@dataclass(frozen=True)
class BabyProfile:
    baby_id: int
    age_months: int
    confirmed_allergens: frozenset[str]
    avoidance: frozenset[str]
    tried_ingredient_ids: frozenset[int]
    observing_ingredient_id: int | None
    recent_recipe_ids: frozenset[int]
    liked_targets: frozenset[str]
    disliked_targets: frozenset[str]

    def to_baby_context(self) -> BabyContext:
        return BabyContext(
            age_months=self.age_months,
            confirmed_allergens=self.confirmed_allergens,
            avoidance=self.avoidance,
            tried_ingredient_ids=self.tried_ingredient_ids,
        )


def build_profile(session: Session, baby_id: int, today: date) -> BabyProfile:
    baby = session.get(Baby, baby_id)
    if baby is None:
        raise ValueError(f"baby {baby_id} not found")

    age = _age_months(baby.birth_date, today=today)

    allergens = list(session.execute(
        select(BabyAllergen).where(BabyAllergen.baby_id == baby_id)
    ).scalars())
    confirmed = frozenset(a.ingredient_or_group for a in allergens if a.type == AllergenType.confirmed)
    avoidance = frozenset(a.ingredient_or_group for a in allergens if a.type == AllergenType.avoidance)

    tried_rows = list(session.execute(
        select(BabyTriedIngredient).where(BabyTriedIngredient.baby_id == baby_id)
    ).scalars())
    tried_ids = frozenset(t.ingredient_id for t in tried_rows)

    # observing: status=observing_3d AND within 3-day window; most recent if several
    observing_id = None
    observing_candidates = [
        t for t in tried_rows
        if t.status == TriedStatus.observing_3d and (today - t.first_tried_date).days < 3
    ]
    if observing_candidates:
        observing_id = max(observing_candidates, key=lambda t: t.first_tried_date).ingredient_id

    seven_days_ago = today - timedelta(days=7)
    recent = frozenset(
        f.recipe_id for f in session.execute(
            select(MealFeedback).where(
                MealFeedback.baby_id == baby_id,
                MealFeedback.date >= seven_days_ago,
                MealFeedback.date <= today,
            )
        ).scalars()
    )

    prefs = list(session.execute(
        select(BabyPreference).where(BabyPreference.baby_id == baby_id)
    ).scalars())
    liked = frozenset(p.target for p in prefs if p.sentiment == PreferenceSentiment.like)
    disliked = frozenset(p.target for p in prefs if p.sentiment == PreferenceSentiment.dislike)

    return BabyProfile(
        baby_id=baby_id,
        age_months=age,
        confirmed_allergens=confirmed,
        avoidance=avoidance,
        tried_ingredient_ids=tried_ids,
        observing_ingredient_id=observing_id,
        recent_recipe_ids=recent,
        liked_targets=liked,
        disliked_targets=disliked,
    )
