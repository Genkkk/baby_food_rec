from datetime import date, datetime, timedelta, timezone

from app.auth import create_access_token
from app.config import settings
from app.llm.scripted import ScriptedLLM
from app.models.account import Baby, User
from app.routers.recommend import get_llm_service


def _auth():
    return {"Authorization": f"Bearer {create_access_token(1, '13800000000')}"}


def _seed_free(client, db_session):
    db_session.add(User(phone="13800000000", id=1))  # tier=free
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2025, 11, 5)))
    db_session.flush()
    client.app.dependency_overrides[get_llm_service] = lambda: ScriptedLLM([
        {"content": '{"choices": {}, "summary": "x"}', "usage": {"prompt_tokens": 1, "completion_tokens": 1, "total_tokens": 2}},
    ])


def _seed_vip(client, db_session):
    db_session.add(User(phone="13800000000", id=1, tier="vip",
                        membership_expires_at=datetime.now(timezone.utc) + timedelta(days=5)))
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2025, 11, 5)))
    db_session.flush()
    client.app.dependency_overrides[get_llm_service] = lambda: ScriptedLLM([
        {"content": '{"choices": {}, "summary": "x"}', "usage": {"prompt_tokens": 1, "completion_tokens": 1, "total_tokens": 2}},
    ])


def test_by_ingredients_blocked_for_free_user(client, db_session, seed_data):
    _seed_free(client, db_session)
    resp = client.post("/api/recommend/by-ingredients",
                       json={"meal": "lunch", "ingredients": ["鸡蛋"]}, headers=_auth())
    assert resp.status_code == 403
    assert "会员" in resp.json()["detail"]


def test_by_ingredients_open_for_vip(client, db_session, seed_data):
    _seed_vip(client, db_session)
    resp = client.post("/api/recommend/by-ingredients",
                       json={"meal": "lunch", "ingredients": ["鸡蛋"]}, headers=_auth())
    assert resp.status_code == 200


def test_today_response_includes_tier_and_remaining(client, db_session, seed_data):
    _seed_vip(client, db_session)
    resp = client.get("/api/recommend/today", headers=_auth())
    assert resp.status_code == 200
    body = resp.json()
    assert body["tier"] == "vip"
    assert "remaining_today" in body
    assert body["remaining_today"] <= settings.vip_daily_calls


def test_free_user_exhausts_at_daily_free_calls(client, db_session, seed_data):
    _seed_free(client, db_session)
    # 每次消耗额度;用满 daily_free_calls 次后 regenerate → 402
    for _ in range(settings.daily_free_calls):
        client.app.dependency_overrides[get_llm_service] = lambda: ScriptedLLM([
            {"content": '{"choices": {}, "summary": "x"}', "usage": {"prompt_tokens": 1, "completion_tokens": 1, "total_tokens": 2}},
        ])
        r = client.post("/api/recommend/swap", json={"meal": "lunch", "exclude_recipe_id": 1}, headers=_auth())
        assert r.status_code == 200
    # 第 daily_free_calls+1 次 → 402
    client.app.dependency_overrides[get_llm_service] = lambda: ScriptedLLM([
        {"content": '{"choices": {}, "summary": "x"}', "usage": {"prompt_tokens": 1, "completion_tokens": 1, "total_tokens": 2}},
    ])
    r = client.post("/api/recommend/swap", json={"meal": "lunch", "exclude_recipe_id": 1}, headers=_auth())
    assert r.status_code == 402
