from datetime import date

import app.models  # noqa: F401
from app.models.account import Baby, User
from app.models.food import Ingredient, Recipe
from app.models.plan import DailyPlan, MealFeedback


def _baby_and_recipe(db_session):
    user = User(phone="13600000000")
    db_session.add(user)
    db_session.flush()
    baby = Baby(user_id=user.id, name="宝", birth_date=date(2025, 10, 1))
    db_session.add(baby)
    db_session.flush()
    ing = Ingredient(name="苹果", category="水果", min_age_months=6)
    db_session.add(ing)
    db_session.flush()
    recipe = Recipe(
        name="苹果泥", min_age=6, max_age=12, texture="puree", meal_type="snack",
    )
    db_session.add(recipe)
    db_session.flush()
    return baby.id, recipe.id


def test_daily_plan_persists(db_session):
    baby_id, _ = _baby_and_recipe(db_session)
    plan = DailyPlan(
        baby_id=baby_id, date=date(2026, 7, 5),
        meals={"lunch": {"recipe_id": 1}, "snack": {"recipe_id": 2}},
        llm_explanation="午餐补铁,加餐水果",
    )
    db_session.add(plan)
    db_session.commit()
    fetched = db_session.get(DailyPlan, plan.id)
    assert fetched is not None
    assert fetched.meals["lunch"]["recipe_id"] == 1
    assert fetched.llm_explanation == "午餐补铁,加餐水果"


def test_meal_feedback_persists(db_session):
    baby_id, recipe_id = _baby_and_recipe(db_session)
    fb = MealFeedback(
        baby_id=baby_id, recipe_id=recipe_id, date=date(2026, 7, 5),
        status="ate", rating="love", note="吃光了",
    )
    db_session.add(fb)
    db_session.commit()
    fetched = db_session.query(MealFeedback).filter_by(baby_id=baby_id).one()
    assert fetched.status.value == "ate"
    assert fetched.rating.value == "love"
    assert fetched.daily_plan_id is None
