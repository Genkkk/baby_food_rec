from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import get_current_user_id
from app.config import settings
from app.credits import today_call_count
from app.db.session import get_session

router = APIRouter(prefix="/api/credits", tags=["credits"])


@router.get("/remaining")
def get_remaining(
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
):
    """Remaining free recommend calls today + the daily cap.

    Read-only (no advisory lock): today_call_count is DB-side CURRENT_DATE
    and the quota race (count-check -> LLM -> ledger write) is already
    serialized by acquire_quota_lock inside the recommend endpoints.
    """
    used = today_call_count(session, user_id)
    return {
        "remaining_free_calls": max(0, settings.daily_free_calls - used),
        "daily_free_calls": settings.daily_free_calls,
    }
