import app.models  # noqa: F401
from app.models.food import Ingredient, Recipe, RecipeIngredient


def test_create_recipe_with_ingredients(db_session):
    rice = Ingredient(
        name="米粉", category="谷类", min_age_months=6,
        nutrition={"iron_mg": 5.0},
    )
    beef = Ingredient(
        name="牛肉", category="肉类", min_age_months=6,
        allergen_group=None, nutrition={"iron_mg": 3.0, "protein_g": 20.0},
    )
    db_session.add_all([rice, beef])
    db_session.flush()

    recipe = Recipe(
        name="牛肉米粉糊", min_age=6, max_age=9,
        texture="puree", meal_type="lunch",
        steps=["蒸熟牛肉", "打成泥", "拌入米粉"],
        portions_by_age={"6": "30g", "8": "60g"},
        nutrition={"iron_mg": 4.0},
        tags=["补铁"],
    )
    recipe.ingredients = [
        RecipeIngredient(ingredient_id=rice.id, amount="20", unit="g"),
        RecipeIngredient(ingredient_id=beef.id, amount="30", unit="g"),
    ]
    db_session.add(recipe)
    db_session.commit()

    fetched = db_session.get(Recipe, recipe.id)
    assert fetched is not None
    assert fetched.texture.value == "puree"
    assert len(fetched.ingredients) == 2
    assert fetched.steps == ["蒸熟牛肉", "打成泥", "拌入米粉"]


def test_ingredient_name_is_unique(db_session):
    from sqlalchemy.exc import IntegrityError

    db_session.add(Ingredient(name="南瓜", category="蔬菜", min_age_months=6))
    db_session.commit()
    db_session.add(Ingredient(name="南瓜", category="蔬菜", min_age_months=6))
    try:
        db_session.commit()
        raise AssertionError("expected IntegrityError for duplicate ingredient")
    except IntegrityError:
        db_session.rollback()
