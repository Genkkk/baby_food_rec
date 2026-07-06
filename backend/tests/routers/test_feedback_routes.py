from datetime import date
from app.auth import create_access_token
from app.models.account import User, Baby
from app.models.food import Ingredient, Recipe, RecipeIngredient
from app.models.plan import MealFeedback
from app.models.profile import BabyAllergen, BabyPreference, BabyTriedIngredient


def _seed_baby_with_recipe(db_session):
    """Create user + baby + a recipe with a high-allergen ingredient."""
    user = User(phone="13800000000", id=1)
    baby = Baby(user_id=1, name="宝", birth_date=date(2025, 11, 5))
    db_session.add_all([user, baby])
    egg = Ingredient(name="蛋黄", category="蛋类", min_age_months=6, allergen_group="蛋", id=10)
    rice = Ingredient(name="米粉", category="谷类", min_age_months=6, id=11)
    db_session.add_all([egg, rice])
    db_session.flush()
    recipe = Recipe(name="蛋黄米糊", min_age=6, max_age=9, texture="puree", meal_type="breakfast", id=20)
    db_session.add(recipe)
    db_session.flush()
    db_session.add_all([
        RecipeIngredient(recipe_id=20, ingredient_id=10, amount="1", unit="个"),
        RecipeIngredient(recipe_id=20, ingredient_id=11, amount="20", unit="g"),
    ])
    db_session.flush()
    return baby.id, recipe.id, egg.id, rice.id


def _auth():
    return {"Authorization": f"Bearer {create_access_token(1, '13800000000')}"}


def test_feedback_ate_writes_observing_for_high_allergen(client, db_session):
    baby_id, recipe_id, egg_id, rice_id = _seed_baby_with_recipe(db_session)
    resp = client.post("/api/feedback", json={
        "recipe_id": recipe_id, "status": "ate", "rating": "love"
    }, headers=_auth())
    assert resp.status_code == 200
    data = resp.json()
    assert "蛋黄" in data["tried_new"]
    # verify tried_ingredient written
    tried = db_session.query(BabyTriedIngredient).filter_by(baby_id=baby_id).all()
    assert len(tried) == 2  # egg + rice
    egg_tried = next(t for t in tried if t.ingredient_id == egg_id)
    assert egg_tried.status.value == "observing_3d"  # high-allergen
    rice_tried = next(t for t in tried if t.ingredient_id == rice_id)
    assert rice_tried.status.value == "cleared"  # non-high-allergen
    # verify preference written
    pref = db_session.query(BabyPreference).filter_by(baby_id=baby_id).one()
    assert pref.sentiment.value == "like"


def test_feedback_refused_does_not_write_tried(client, db_session):
    baby_id, recipe_id, _, _ = _seed_baby_with_recipe(db_session)
    resp = client.post("/api/feedback", json={
        "recipe_id": recipe_id, "status": "refused"
    }, headers=_auth())
    assert resp.status_code == 200
    assert db_session.query(BabyTriedIngredient).filter_by(baby_id=baby_id).count() == 0


def test_feedback_duplicate_ingredient_not_re_tried(client, db_session):
    baby_id, recipe_id, egg_id, rice_id = _seed_baby_with_recipe(db_session)
    # pre-seed: egg already tried
    db_session.add(BabyTriedIngredient(baby_id=baby_id, ingredient_id=egg_id,
                                       first_tried_date=date(2026, 7, 1), status="cleared"))
    db_session.flush()
    resp = client.post("/api/feedback", json={
        "recipe_id": recipe_id, "status": "ate"
    }, headers=_auth())
    assert resp.status_code == 200
    # only rice is new; egg already tried
    assert "蛋黄" not in resp.json()["tried_new"]
    assert "米粉" in resp.json()["tried_new"]
