import json
from pathlib import Path

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.enums import ChokingHazardLevel, MealType, Texture
from app.models.food import Ingredient, Recipe, RecipeIngredient
from app.rules.seed_validate import validate_recipe_structure

DATA_DIR = Path(__file__).parent / "data"

_RECIPE_FIELDS = (
    "min_age", "max_age", "texture", "meal_type", "steps",
    "portions_by_age", "nutrition", "prep_min", "cook_min",
    "source_note", "tags",
)


def load_ingredients(session: Session) -> int:
    items = json.loads((DATA_DIR / "ingredients.json").read_text(encoding="utf-8"))
    count = 0
    for it in items:
        existing = session.execute(
            select(Ingredient).where(Ingredient.name == it["name"])
        ).scalar_one_or_none()
        if existing is None:
            session.add(Ingredient(
                name=it["name"], category=it["category"], min_age_months=it["min_age_months"],
                allergen_group=it.get("allergen_group"), nutrition=it.get("nutrition") or {},
                safety_notes=it.get("safety_notes"),
                choking_hazard_level=ChokingHazardLevel(it.get("choking_hazard_level", "none")),
            ))
        else:
            existing.category = it["category"]
            existing.min_age_months = it["min_age_months"]
            existing.allergen_group = it.get("allergen_group")
            existing.nutrition = it.get("nutrition") or {}
            existing.safety_notes = it.get("safety_notes")
            existing.choking_hazard_level = ChokingHazardLevel(it.get("choking_hazard_level", "none"))
        count += 1
    session.flush()
    return count


def load_recipes(session: Session) -> tuple[int, list[str]]:
    items = json.loads((DATA_DIR / "recipes.json").read_text(encoding="utf-8"))
    ing_by_name = {i.name: i for i in session.execute(select(Ingredient)).scalars()}
    loaded = 0
    rejected: list[str] = []

    for it in items:
        refs = it["ingredients"]
        missing = [r["name"] for r in refs if r["name"] not in ing_by_name]
        if missing:
            rejected.append(f"{it['name']}: 缺食材 {missing}")
            continue
        ings = [ing_by_name[r["name"]] for r in refs]

        candidate = Recipe(
            name=it["name"], min_age=it["min_age"], max_age=it["max_age"],
            texture=Texture(it["texture"]), meal_type=MealType(it["meal_type"]),
            steps=it.get("steps") or [], portions_by_age=it.get("portions_by_age") or {},
            nutrition=it.get("nutrition") or {}, prep_min=it.get("prep_min", 0),
            cook_min=it.get("cook_min", 0), source_note=it.get("source_note"),
            tags=it.get("tags") or [],
        )
        blocks = [v for v in validate_recipe_structure(candidate, ings) if v.severity == "block"]
        if blocks:
            rejected.append(f"{it['name']}: {sorted({v.rule for v in blocks})}")
            continue

        existing = session.execute(
            select(Recipe).where(Recipe.name == it["name"])
        ).scalar_one_or_none()
        if existing is None:
            session.add(candidate)
            session.flush()
            rec = candidate
        else:
            for k in _RECIPE_FIELDS:
                setattr(existing, k, getattr(candidate, k))
            session.execute(delete(RecipeIngredient).where(RecipeIngredient.recipe_id == existing.id))
            rec = existing

        for r in refs:
            session.add(RecipeIngredient(
                recipe_id=rec.id, ingredient_id=ing_by_name[r["name"]].id,
                amount=r["amount"], unit=r["unit"],
            ))
        loaded += 1

    session.flush()
    return loaded, rejected
