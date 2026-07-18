from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.config import settings
from app.models.account import User
from app.models.enums import MembershipTier


def _as_utc(dt: datetime) -> datetime:
    """Treat offset-naive datetimes as UTC.

    Postgres (DateTime(timezone=True)) round-trips as aware; SQLite strips tzinfo
    on round-trip, so a value read back from the test DB is naive even though the
    column is defined tz-aware. Coercing here lets the same code work in both.
    """
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def effective_tier(user: User) -> MembershipTier:
    """读时计算当前有效 tier。VIP 且未到期 → vip,否则 free。不写库、无后台 job。"""
    if user.tier == MembershipTier.vip.value:
        exp = user.membership_expires_at
        if exp is None or _as_utc(exp) > datetime.now(timezone.utc):
            return MembershipTier.vip
    return MembershipTier.free


def daily_quota_for_tier(tier: MembershipTier) -> int:
    return settings.vip_daily_calls if tier == MembershipTier.vip else settings.daily_free_calls


def activate_or_extend(session: Session, user: User, period_days: int) -> datetime:
    """开通或续费。未到期续费在 expires_at 上叠加 period_days(不丢剩余天数);
    否则从 now 起 period_days。返回新的 expires_at(调用方负责 flush/commit)。"""
    now = datetime.now(timezone.utc)
    base = user.membership_expires_at
    if user.tier == MembershipTier.vip.value and base is not None and _as_utc(base) > now:
        expires = _as_utc(base) + timedelta(days=period_days)
    else:
        expires = now + timedelta(days=period_days)
    user.tier = MembershipTier.vip.value
    user.membership_expires_at = expires
    return expires
