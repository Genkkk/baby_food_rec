import pytest

from app.models.enums import ChokingHazardLevel, MealType, Texture
from app.models.food import Ingredient, Recipe
from app.rules.context import BabyContext


def make_ingredient(
    name="米粉", min_age_months=6, category="谷类",
    allergen_group=None, choking_hazard_level=ChokingHazardLevel.none,
    nutrition=None, safety_notes=None, _id=None,
):
    ing = Ingredient(
        name=name, category=category, min_age_months=min_age_months,
        allergen_group=allergen_group, choking_hazard_level=choking_hazard_level,
        nutrition=nutrition or {}, safety_notes=safety_notes,
    )
    if _id is not None:
        ing.id = _id
    return ing


def make_recipe(
    name="食谱", min_age=6, max_age=12, texture=Texture.puree,
    meal_type=MealType.lunch, _id=None,
):
    r = Recipe(name=name, min_age=min_age, max_age=max_age, texture=texture, meal_type=meal_type)
    if _id is not None:
        r.id = _id
    return r


def make_ctx(age_months=8, confirmed_allergens=frozenset(), avoidance=frozenset(), tried_ingredient_ids=frozenset()):
    return BabyContext(
        age_months=age_months,
        confirmed_allergens=confirmed_allergens,
        avoidance=avoidance,
        tried_ingredient_ids=tried_ingredient_ids,
    )


@pytest.fixture
def ctx():
    return make_ctx


@pytest.fixture
def ingredient():
    return make_ingredient


@pytest.fixture
def recipe():
    return make_recipe


@pytest.fixture
def make_recipe_fixture():
    return make_recipe
