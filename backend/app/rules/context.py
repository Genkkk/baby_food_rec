from dataclasses import dataclass, field

from app.models.food import Ingredient, Recipe


@dataclass(frozen=True)
class BabyContext:
    age_months: int
    confirmed_allergens: frozenset[str]
    avoidance: frozenset[str]
    tried_ingredient_ids: frozenset[int] = field(default=frozenset())


@dataclass(frozen=True)
class Violation:
    rule: str
    severity: str   # "block" | "warn"
    reason: str


@dataclass(frozen=True)
class ResolvedRecipe:
    recipe: Recipe
    ingredients: list[Ingredient]
