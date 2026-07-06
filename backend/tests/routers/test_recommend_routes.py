import json
from datetime import date
from app.auth import create_access_token
from app.llm.mock import MockLLMService
from app.models.account import User, Baby
from app.models.food import Recipe


def _auth():
    return {"Authorization": f"Bearer {create_access_token(1, '13800000000')}"}


def _seed(client, db_session, mock_llm):
    """Override get_llm_service + seed user/baby."""
    from app.routers.recommend import get_llm_service
    client.app.dependency_overrides[get_llm_service] = lambda: mock_llm
    db_session.add(User(phone="13800000000", id=1))
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2025, 11, 5)))
    db_session.flush()


def _rid(db_session, name):
    return db_session.query(Recipe).filter_by(name=name).one().id


def test_get_today_returns_meals(client, db_session, seed_data):
    mock_llm = MockLLMService([])  # empty → always LLMError → degrade to sort_key top-1
    _seed(client, db_session, mock_llm)
    resp = client.get("/api/recommend/today", headers=_auth())
    assert resp.status_code == 200
    meals = resp.json()["meals"]
    assert set(meals.keys()) == {"breakfast", "lunch", "dinner", "snack"}


def test_swap_changes_meal(client, db_session, seed_data):
    # first get today's plan
    mock_llm = MockLLMService([])
    _seed(client, db_session, mock_llm)
    resp = client.get("/api/recommend/today", headers=_auth())
    bf_id = resp.json()["meals"]["breakfast"]["recipe_id"]
    # swap breakfast
    resp2 = client.post("/api/recommend/swap", json={
        "meal": "breakfast", "exclude_recipe_id": bf_id
    }, headers=_auth())
    assert resp2.status_code == 200
    new_bf = resp2.json()["meals"]["breakfast"]["recipe_id"]
    assert new_bf != bf_id


def test_by_ingredients_returns_missing(client, db_session, seed_data):
    mock_llm = MockLLMService([])
    _seed(client, db_session, mock_llm)
    resp = client.post("/api/recommend/by-ingredients", json={
        "meal": "lunch", "ingredients": ["牛肉"]
    }, headers=_auth())
    assert resp.status_code == 200
    data = resp.json()
    assert "meals" in data
    assert "missing" in data
    assert isinstance(data["missing"], list)


def test_no_token_rejected(client):
    resp = client.get("/api/recommend/today")
    assert resp.status_code == 401
