from app.auth import create_access_token
from app.config import settings
from app.models.account import User
from app.models.credit import CreditLedger


def _auth():
    return {"Authorization": f"Bearer {create_access_token(1, '13800000000')}"}


def _seed(db_session):
    db_session.add(User(phone="13800000000", id=1))
    db_session.flush()


def test_remaining_zero_rows_returns_full_quota(client, db_session):
    _seed(db_session)
    resp = client.get("/api/credits/remaining", headers=_auth())
    assert resp.status_code == 200
    body = resp.json()
    assert body["remaining_free_calls"] == settings.daily_free_calls
    assert body["daily_free_calls"] == settings.daily_free_calls


def test_remaining_with_usage_returns_daily_minus_used(client, db_session):
    _seed(db_session)
    used = settings.daily_free_calls - 1  # 2 rows -> remaining 1
    for _ in range(used):
        db_session.add(CreditLedger(
            user_id=1, scenario="today", model="deepseek-chat",
            prompt_tokens=1, completion_tokens=1, total_tokens=2, credits=4,
        ))
    db_session.flush()
    resp = client.get("/api/credits/remaining", headers=_auth())
    assert resp.status_code == 200
    body = resp.json()
    assert body["remaining_free_calls"] == settings.daily_free_calls - used
    assert body["daily_free_calls"] == settings.daily_free_calls


def test_remaining_clamps_to_zero_when_over_quota(client, db_session):
    _seed(db_session)
    for _ in range(settings.daily_free_calls):
        db_session.add(CreditLedger(
            user_id=1, scenario="today", model="deepseek-chat",
            prompt_tokens=1, completion_tokens=1, total_tokens=2, credits=4,
        ))
    db_session.flush()
    resp = client.get("/api/credits/remaining", headers=_auth())
    assert resp.status_code == 200
    assert resp.json()["remaining_free_calls"] == 0


def test_remaining_no_token_rejected(client):
    resp = client.get("/api/credits/remaining")
    assert resp.status_code == 401
