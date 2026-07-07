from datetime import date

from app.models.food import Recipe
from app.recommend.recipe_summary import recipe_summaries


def test_returns_summary_fields(db_session, seed_data):
    r = db_session.query(Recipe).first()
    out = recipe_summaries(db_session, [r.id])
    assert set(out[r.id].keys()) == {"recipe_id", "name", "texture", "prep_min", "cook_min", "tags"}
    assert out[r.id]["name"] == r.name


def test_skips_unknown_ids(db_session, seed_data):
    out = recipe_summaries(db_session, [999999])
    assert out == {}


def test_empty_input_returns_empty(db_session, seed_data):
    assert recipe_summaries(db_session, []) == {}


def test_texture_value_is_string(db_session, seed_data):
    """texture is an enum in the model; summary should serialize to its value."""
    r = db_session.query(Recipe).first()
    out = recipe_summaries(db_session, [r.id])
    # texture value should be the enum's .value (a str), not the enum object
    assert out[r.id]["texture"] == r.texture.value
