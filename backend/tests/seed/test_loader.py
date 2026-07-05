import json
from pathlib import Path

from app.models.food import Ingredient, Recipe, RecipeIngredient
from app.seed import loader


def _write_data(tmp_path: Path, ingredients, recipes):
    # write data files directly into tmp_path; tests patch loader.DATA_DIR = tmp_path
    (tmp_path / "ingredients.json").write_text(json.dumps(ingredients, ensure_ascii=False), encoding="utf-8")
    (tmp_path / "recipes.json").write_text(json.dumps(recipes, ensure_ascii=False), encoding="utf-8")


def test_load_ingredients_inserts_and_is_idempotent(db_session, monkeypatch, tmp_path):
    _write_data(tmp_path, [
        {"name": "米粉", "category": "谷类", "min_age_months": 6, "allergen_group": None,
         "choking_hazard_level": "none", "nutrition": {}, "safety_notes": None},
    ], [])
    monkeypatch.setattr(loader, "DATA_DIR", tmp_path)

    assert loader.load_ingredients(db_session) == 1
    assert loader.load_ingredients(db_session) == 1   # idempotent
    assert db_session.query(Ingredient).count() == 1


def test_load_recipes_inserts_with_ingredients(db_session, monkeypatch, tmp_path):
    _write_data(tmp_path, [
        {"name": "米粉", "category": "谷类", "min_age_months": 6, "allergen_group": None,
         "choking_hazard_level": "none", "nutrition": {}, "safety_notes": None},
        {"name": "牛肉", "category": "肉类", "min_age_months": 6, "allergen_group": None,
         "choking_hazard_level": "none", "nutrition": {}, "safety_notes": None},
    ], [
        {"name": "牛肉米粉糊", "min_age": 6, "max_age": 9, "texture": "puree", "meal_type": "lunch",
         "steps": [], "portions_by_age": {}, "nutrition": {}, "prep_min": 5, "cook_min": 10,
         "source_note": None, "tags": [],
         "ingredients": [{"name": "米粉", "amount": "20", "unit": "g"},
                         {"name": "牛肉", "amount": "30", "unit": "g"}]},
    ])
    monkeypatch.setattr(loader, "DATA_DIR", tmp_path)

    loader.load_ingredients(db_session)
    loaded, rejected = loader.load_recipes(db_session)
    assert loaded == 1 and rejected == []
    rec = db_session.query(Recipe).one()
    assert rec.name == "牛肉米粉糊"
    assert db_session.query(RecipeIngredient).count() == 2


def test_load_recipes_rejects_violating(db_session, monkeypatch, tmp_path):
    _write_data(tmp_path, [
        {"name": "鲨鱼", "category": "鱼类", "min_age_months": 6, "allergen_group": None,
         "choking_hazard_level": "none", "nutrition": {}, "safety_notes": None},
    ], [
        {"name": "鲨鱼泥", "min_age": 6, "max_age": 9, "texture": "puree", "meal_type": "lunch",
         "steps": [], "portions_by_age": {}, "nutrition": {}, "prep_min": 0, "cook_min": 0,
         "source_note": None, "tags": [],
         "ingredients": [{"name": "鲨鱼", "amount": "30", "unit": "g"}]},
    ])
    monkeypatch.setattr(loader, "DATA_DIR", tmp_path)

    loader.load_ingredients(db_session)
    loaded, rejected = loader.load_recipes(db_session)
    assert loaded == 0
    assert len(rejected) == 1 and "鲨鱼泥" in rejected[0]
    assert db_session.query(Recipe).count() == 0


def test_load_recipes_missing_ingredient_rejected(db_session, monkeypatch, tmp_path):
    _write_data(tmp_path, [], [
        {"name": "幽灵食谱", "min_age": 6, "max_age": 9, "texture": "puree", "meal_type": "lunch",
         "steps": [], "portions_by_age": {}, "nutrition": {}, "prep_min": 0, "cook_min": 0,
         "source_note": None, "tags": [],
         "ingredients": [{"name": "不存在的食材", "amount": "10", "unit": "g"}]},
    ])
    monkeypatch.setattr(loader, "DATA_DIR", tmp_path)

    loader.load_ingredients(db_session)
    loaded, rejected = loader.load_recipes(db_session)
    assert loaded == 0
    assert len(rejected) == 1 and "幽灵食谱" in rejected[0]
