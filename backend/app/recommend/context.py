from dataclasses import dataclass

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
