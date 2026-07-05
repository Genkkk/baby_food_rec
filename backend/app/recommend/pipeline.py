from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.enums import MealType
from app.models.food import Ingredient, Recipe, RecipeIngredient
from app.models.plan import DailyPlan
from app.recommend.context import build_profile
from app.recommend.rules_observation import one_new_allergen_rule
from app.recommend.scoring import sort_key
from app.rules.context import ResolvedRecipe
from app.rules.engine import filter_recipes

_MEAL_ORDER = (
    MealType.breakfast, MealType.lunch, MealType.dinner, MealType.snack,
)


def _recipes_of_meal(session: Session, meal_type: MealType) -> list[tuple[Recipe, list[Ingredient]]]:
    recipes = list(session.execute(
        select(Recipe).where(Recipe.meal_type == meal_type)
    ).scalars())
    out: list[tuple[Recipe, list[Ingredient]]] = []
    for r in recipes:
        ingredient_ids = [ri.ingredient_id for ri in session.execute(
            select(RecipeIngredient).where(RecipeIngredient.recipe_id == r.id)
        ).scalars()]
        ings = list(session.execute(
            select(Ingredient).where(Ingredient.id.in_(ingredient_ids))
        ).scalars()) if ingredient_ids else []
        out.append((r, ings))
    return out


def recommend_today(session: Session, baby_id: int, today: date) -> DailyPlan:
    existing = session.execute(
        select(DailyPlan).where(DailyPlan.baby_id == baby_id, DailyPlan.date == today)
    ).scalar_one_or_none()
    if existing is not None:
        return existing

    profile = build_profile(session, baby_id, today)
    ctx = profile.to_baby_context()

    meals: dict[str, dict | None] = {}
    for meal_type in _MEAL_ORDER:
        candidates = _recipes_of_meal(session, meal_type)
        rrs = [ResolvedRecipe(r, ings) for (r, ings) in candidates]
        allowed = filter_recipes(rrs, ctx)
        allowed = [rr for rr in allowed if not one_new_allergen_rule(rr, profile)]
        allowed.sort(key=lambda rr: sort_key(rr, profile))
        meals[meal_type.value] = {"recipe_id": allowed[0].recipe.id} if allowed else None

    plan = DailyPlan(baby_id=baby_id, date=today, meals=meals, llm_explanation=None)
    session.add(plan)
    session.flush()
    return plan
