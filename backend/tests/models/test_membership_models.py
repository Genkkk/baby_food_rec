from datetime import date, datetime, timezone, timedelta

from app.models.account import User
from app.models.daily_quota_usage import DailyQuotaUsage
from app.models.enums import MembershipTier, OrderStatus
from app.models.order import Order


def test_user_defaults_to_free_tier(db_session):
    u = User(phone="13900000000")
    db_session.add(u)
    db_session.flush()
    assert u.tier == "free"
    assert u.membership_expires_at is None


def test_order_defaults_to_pending(db_session):
    db_session.add(User(phone="13900000000", id=1))
    db_session.flush()
    o = Order(user_id=1, order_no="BFR1", plan_id="monthly",
              amount_fen=1800, period_days=30, provider="mock")
    db_session.add(o)
    db_session.flush()
    assert o.status == "pending"
    assert o.amount_fen == 1800
    assert o.paid_at is None


def test_daily_quota_usage_composite_pk(db_session):
    db_session.add(User(phone="13900000000", id=1))
    db_session.flush()
    db_session.add(DailyQuotaUsage(user_id=1, usage_date=date(2026, 7, 18), call_count=3))
    db_session.flush()
    row = db_session.get(DailyQuotaUsage, (1, date(2026, 7, 18)))
    assert row is not None and row.call_count == 3


def test_enums_are_str_backed():
    assert MembershipTier.free == "free"
    assert MembershipTier.vip == "vip"
    assert OrderStatus.pending == "pending"
    assert OrderStatus.paid == "paid"
