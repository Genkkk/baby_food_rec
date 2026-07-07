import json
from datetime import date
from app.auth import create_access_token
from app.llm.scripted import ScriptedLLM
from app.models.account import User, Baby
from app.models.credit import CreditLedger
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
    mock_llm = ScriptedLLM([])  # empty → always LLMError → degrade to sort_key top-1
    _seed(client, db_session, mock_llm)
    resp = client.get("/api/recommend/today", headers=_auth())
    assert resp.status_code == 200
    meals = resp.json()["meals"]
    assert set(meals.keys()) == {"breakfast", "lunch", "dinner", "snack"}


def test_swap_changes_meal(client, db_session, seed_data):
    # first get today's plan
    mock_llm = ScriptedLLM([])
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
    mock_llm = ScriptedLLM([])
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


def _today_choices(db_session):
    return {
        "breakfast": {"recipe_id": _rid(db_session, "米粉糊"), "reason": "补铁"},
        "lunch": {"recipe_id": _rid(db_session, "西兰花牛肉泥"), "reason": "蔬菜蛋白"},
        "dinner": {"recipe_id": _rid(db_session, "胡萝卜南瓜泥"), "reason": "维A"},
        "snack": {"recipe_id": _rid(db_session, "苹果泥"), "reason": "水果"},
    }


def test_today_records_credit_on_llm_success(client, db_session, seed_data):
    ch = _today_choices(db_session)
    body = json.dumps({"choices": ch, "summary": "今天补铁"})
    mock_llm = ScriptedLLM([{
        "content": body,
        "usage": {"prompt_tokens": 50, "completion_tokens": 20, "total_tokens": 70},
    }])
    _seed(client, db_session, mock_llm)
    resp = client.get("/api/recommend/today", headers=_auth())
    assert resp.status_code == 200
    rows = db_session.query(CreditLedger).all()
    assert len(rows) == 1
    row = rows[0]
    assert row.scenario == "today"
    assert row.prompt_tokens == 50
    assert row.completion_tokens == 20
    assert row.total_tokens == 70
    # credits = 50*1 + 20*3 = 110 (input weight 1, output weight 3)
    assert row.credits == 110
    assert row.user_id == 1


def test_today_degrade_writes_no_credit(client, db_session, seed_data):
    # ScriptedLLM([]) -> LLMError on every call -> rule degrade, usage None
    mock_llm = ScriptedLLM([])
    _seed(client, db_session, mock_llm)
    resp = client.get("/api/recommend/today", headers=_auth())
    assert resp.status_code == 200
    assert db_session.query(CreditLedger).count() == 0
