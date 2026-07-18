from datetime import date, datetime, timedelta, timezone

from app.billing.membership import (
    activate_or_extend, daily_quota_for_tier, effective_tier,
)
from app.config import settings
from app.models.account import User
from app.models.enums import MembershipTier


def _vip(expires_at):
    return User(phone="13900000000", tier="vip", membership_expires_at=expires_at)


def test_effective_tier_free_when_no_membership():
    u = User(phone="13900000000")  # defaults: tier=free, expires=None
    assert effective_tier(u) == MembershipTier.free


def test_effective_tier_vip_when_unexpired():
    future = datetime.now(timezone.utc) + timedelta(days=5)
    assert effective_tier(_vip(future)) == MembershipTier.vip


def test_effective_tier_drops_to_free_when_expired():
    past = datetime.now(timezone.utc) - timedelta(days=1)
    assert effective_tier(_vip(past)) == MembershipTier.free


def test_daily_quota_for_tier():
    assert daily_quota_for_tier(MembershipTier.free) == settings.daily_free_calls
    assert daily_quota_for_tier(MembershipTier.vip) == settings.vip_daily_calls


def test_activate_or_extend_from_free(db_session):
    db_session.add(User(phone="13900000000", id=1))
    db_session.flush()
    user = db_session.get(User, 1)
    expires = activate_or_extend(db_session, user, period_days=30)
    db_session.flush()
    assert user.tier == "vip"
    assert user.membership_expires_at == expires
    assert expires > datetime.now(timezone.utc)


def test_activate_or_extend_stacks_when_still_vip(db_session):
    future = datetime.now(timezone.utc) + timedelta(days=10)
    db_session.add(User(phone="13900000000", id=1, tier="vip", membership_expires_at=future))
    db_session.flush()
    user = db_session.get(User, 1)
    expires = activate_or_extend(db_session, user, period_days=30)
    db_session.flush()
    # 续费在原 expires_at 上叠加 30 天(不损失剩余 10 天)
    assert expires == future + timedelta(days=30)
    assert user.membership_expires_at == expires
