from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.billing.membership import daily_quota_for_tier, effective_tier
from app.billing.quota import today_usage_count
from app.db.session import get_session
from app.models.account import User

router = APIRouter(prefix="/api/credits", tags=["credits"])


@router.get("/remaining")
def get_remaining(
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    """Remaining recommend calls today + the daily cap (tier-aware).

    Quota source of truth is the `daily_quota_usage` counter table; `credit_ledger`
    rows are no longer read here. The cap depends on the user's effective tier
    (free=daily_free_calls=3, vip=vip_daily_calls=50).

    Legacy field names `remaining_free_calls` / `daily_free_calls` are kept as
    backcompat aliases whose VALUES are now tier-aware (i.e. for a VIP they
    reflect the VIP cap, not the free cap).
    """
    tier = effective_tier(user)
    cap = daily_quota_for_tier(tier)
    used = today_usage_count(session, user.id)
    remaining = max(0, cap - used)
    return {
        "remaining_today": remaining,
        "remaining_free_calls": remaining,    # backcompat alias (tier-aware value)
        "daily_quota": cap,
        "daily_free_calls": cap,              # backcompat alias (tier-aware value)
    }
