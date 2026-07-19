from datetime import datetime, timedelta, timezone

from sqlalchemy import text

from app.auth import create_access_token
from app.config import settings
from app.models.account import User
from app.models.daily_quota_usage import DailyQuotaUsage


def _auth():
    return {"Authorization": f"Bearer {create_access_token(1, '13800000000')}"}


def _seed(db_session):
    db_session.add(User(phone="13800000000", id=1))
    db_session.flush()


def _make_vip(db_session, user_id=1):
    """Upgrade the seeded user to VIP (membership active for 5 days)."""
    user = db_session.get(User, user_id)
    user.tier = "vip"
    user.membership_expires_at = datetime.now(timezone.utc) + timedelta(days=5)
    db_session.flush()


def _seed_usage(db_session, user_id, count):
    """Pre-fill daily_quota_usage counter (the source of truth post-T3).

    `usage_date` MUST be the DB's CURRENT_DATE (not Python's `date.today()`) so
    it matches what `today_usage_count` reads. SQLite's CURRENT_DATE is UTC while
    `date.today()` is host-local — they diverge in the hours after local midnight,
    which would make these count-based assertions flaky by time-of-day."""
    db_session.add(DailyQuotaUsage(
        user_id=user_id, usage_date=text("CURRENT_DATE"), call_count=count,
    ))
    db_session.flush()


def test_remaining_zero_rows_returns_full_quota(client, db_session):
    _seed(db_session)
    resp = client.get("/api/credits/remaining", headers=_auth())
    assert resp.status_code == 200
    body = resp.json()
    # Legacy aliases (backcompat):
    assert body["remaining_free_calls"] == settings.daily_free_calls
    assert body["daily_free_calls"] == settings.daily_free_calls
    # New tier-aware fields:
    assert body["remaining_today"] == settings.daily_free_calls
    assert body["daily_quota"] == settings.daily_free_calls


def test_remaining_with_usage_returns_daily_minus_used(client, db_session):
    _seed(db_session)
    used = settings.daily_free_calls - 1  # 2 calls used -> remaining 1
    _seed_usage(db_session, user_id=1, count=used)
    resp = client.get("/api/credits/remaining", headers=_auth())
    assert resp.status_code == 200
    body = resp.json()
    assert body["remaining_free_calls"] == settings.daily_free_calls - used
    assert body["daily_free_calls"] == settings.daily_free_calls
    # tier-aware aliases mirror the same values
    assert body["remaining_today"] == settings.daily_free_calls - used
    assert body["daily_quota"] == settings.daily_free_calls


def test_remaining_clamps_to_zero_when_over_quota(client, db_session):
    _seed(db_session)
    _seed_usage(db_session, user_id=1, count=settings.daily_free_calls)
    resp = client.get("/api/credits/remaining", headers=_auth())
    assert resp.status_code == 200
    assert resp.json()["remaining_free_calls"] == 0
    assert resp.json()["remaining_today"] == 0


def test_remaining_vip_uses_vip_cap(client, db_session):
    """VIP user: cap comes from settings.vip_daily_calls (50), not free (3)."""
    _seed(db_session)
    _make_vip(db_session)
    # VIP has used 7 calls today -> remaining = 50 - 7 = 43.
    _seed_usage(db_session, user_id=1, count=7)
    resp = client.get("/api/credits/remaining", headers=_auth())
    assert resp.status_code == 200
    body = resp.json()
    assert body["daily_quota"] == settings.vip_daily_calls
    assert body["remaining_today"] == settings.vip_daily_calls - 7
    # Backcompat aliases reflect the SAME tier-aware values (not the free cap).
    assert body["daily_free_calls"] == settings.vip_daily_calls
    assert body["remaining_free_calls"] == settings.vip_daily_calls - 7


def test_remaining_no_token_rejected(client):
    resp = client.get("/api/credits/remaining")
    assert resp.status_code == 401
