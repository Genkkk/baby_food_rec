from app.billing.membership import daily_quota_for_tier
from app.billing.quota import reserve_quota_slot, refund_quota_slot, today_usage_count
from app.config import settings
from app.models.account import User


def _seed(db_session):
    db_session.add(User(phone="13900000000", id=1))
    db_session.flush()


def test_first_reserve_succeeds_and_counts(db_session):
    _seed(db_session)
    assert reserve_quota_slot(db_session, 1, settings.daily_free_calls) is True
    db_session.flush()
    assert today_usage_count(db_session, 1) == 1


def test_reserve_until_cap_then_blocks(db_session):
    _seed(db_session)
    cap = settings.daily_free_calls  # 3
    for _ in range(cap):
        assert reserve_quota_slot(db_session, 1, cap) is True
    db_session.flush()
    assert today_usage_count(db_session, 1) == cap
    # 第 cap+1 次被拒(WHERE call_count < cap 不成立 → 无 RETURNING 行)
    assert reserve_quota_slot(db_session, 1, cap) is False
    assert today_usage_count(db_session, 1) == cap


def test_refund_decrements(db_session):
    _seed(db_session)
    cap = settings.daily_free_calls
    for _ in range(cap):
        reserve_quota_slot(db_session, 1, cap)
    db_session.flush()
    refund_quota_slot(db_session, 1)
    db_session.flush()
    assert today_usage_count(db_session, 1) == cap - 1
    # 减回后又能预留 1 次
    assert reserve_quota_slot(db_session, 1, cap) is True


def test_today_usage_count_zero_when_no_rows(db_session):
    _seed(db_session)
    assert today_usage_count(db_session, 1) == 0
