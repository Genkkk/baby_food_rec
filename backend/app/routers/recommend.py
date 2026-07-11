from datetime import date
import logging

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user_id
from app.config import settings
from app.credits import acquire_quota_lock, record_credit_deduction, today_call_count
from app.db.session import SessionLocal, get_session
from app.llm.openai_adapter import OpenAICompatAdapter
from app.llm.scripted import ScriptedLLM
from app.llm.service import LLMService
from app.llm.usage_recorder import MeteredLLM
from app.models.account import Baby
from app.models.plan import DailyPlan
from app.recommend.ai_pipeline import (
    recommend_by_ingredients_ai, recommend_swap_ai, recommend_today_ai,
)
from app.recommend.cache import invalidate_today_plan
from app.recommend.recipe_summary import recipe_summaries
from app.schemas import ByIngredientsRequest, SwapRequest

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/recommend", tags=["recommend"])

# no-key dev fallback: always fails -> rule degrade (sort_key top-1)
_fallback_llm = ScriptedLLM([])


def get_llm_service() -> LLMService:
    if settings.llm_api_key:
        return OpenAICompatAdapter(
            settings.llm_base_url, settings.llm_api_key, settings.llm_model
        )
    return _fallback_llm


def _get_baby_or_404(session: Session, user_id: int) -> Baby:
    baby = session.execute(
        select(Baby).where(Baby.user_id == user_id)
    ).scalars().first()
    if baby is None:
        raise HTTPException(404, "No baby found")
    return baby


def _record_usage(
    metered: MeteredLLM,
    *,
    user_id: int,
    baby_id: int,
    scenario: str,
) -> None:
    """Best-effort: write one credit_ledger row if the LLM was used.

    Uses a SEPARATE session (independent transaction) so a ledger failure can
    never poison or roll back the route's recommendation transaction.

    Degrade path (no usage) -> no row. Never raises: logging must not block
    a successful recommendation.
    """
    usage = metered.total_usage()
    if usage is None:
        return  # degrade path (no real LLM) -> no deduction
    ledger = SessionLocal()
    try:
        record_credit_deduction(
            ledger, user_id=user_id, baby_id=baby_id, scenario=scenario,
            model=settings.llm_model, usage=usage,
        )
        ledger.commit()
    except Exception:  # best-effort: never block a recommendation on credit logging
        ledger.rollback()
        logger.exception("credit deduction failed for user %s scenario %s", user_id, scenario)
    finally:
        ledger.close()


def _meals_with_summary(session: Session, plan) -> dict:
    """Attach per-meal recipe summary (name/texture/prep_min/cook_min/tags).

    Works for both fresh and cached (`DailyPlan` cache-hit) plans. Meals with
    no recipe_id stay as-is (None). Unknown recipe ids (shouldn't happen in
    practice) fall back to the raw pick dict.
    """
    ids = [m["recipe_id"] for m in plan.meals.values() if m]
    summaries = recipe_summaries(session, ids)
    out = {}
    for meal, pick in plan.meals.items():
        if pick and pick.get("recipe_id") in summaries:
            out[meal] = summaries[pick["recipe_id"]]
        else:
            out[meal] = pick
    return out


@router.get("/today")
def get_today(
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
    llm: LLMService = Depends(get_llm_service),
):
    baby = _get_baby_or_404(session, user_id)
    acquire_quota_lock(session, user_id)  # serialize same-user quota check+write (TOCTOU)
    today = date.today()
    # VIEW-ONLY: a cached DailyPlan for today is a pure read — no LLM, no
    # ledger write. Serve it even when quota is exhausted so users can still
    # VIEW the plan they already generated. Quota only gates GENERATING new
    # content (no-cache path below). The cached plan is returned regardless
    # of llm_explanation (rule-degrade plans are still "already generated")
    # and regardless of all-null meals (out-of-range babies' plans are
    # viewable — the frontend handles the honest empty state).
    cached = session.execute(
        select(DailyPlan).where(DailyPlan.baby_id == baby.id, DailyPlan.date == today)
    ).scalar_one_or_none()
    if cached is not None:
        return {
            "meals": _meals_with_summary(session, cached),
            "llm_explanation": cached.llm_explanation,
            "remaining_free_calls": max(
                0, settings.daily_free_calls - today_call_count(session, user_id)
            ),
        }
    # No cached plan -> generate new content. Quota gate fires here.
    if today_call_count(session, user_id) >= settings.daily_free_calls:
        raise HTTPException(
            status_code=402,
            detail=f"今日 {settings.daily_free_calls} 次免费推荐已用完,明日 0:00 重置",
        )
    metered = MeteredLLM(llm)
    plan = recommend_today_ai(session, baby.id, today, metered)
    _record_usage(metered, user_id=user_id, baby_id=baby.id, scenario="today")
    remaining = max(0, settings.daily_free_calls - today_call_count(session, user_id))
    return {
        "meals": _meals_with_summary(session, plan),
        "llm_explanation": plan.llm_explanation,
        "remaining_free_calls": remaining,
    }


@router.post("/today/regenerate")
def regenerate_today(
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
    llm: LLMService = Depends(get_llm_service),
):
    """Force a fresh day-plan. Same shape as GET /today EXCEPT:
    (1) no view-only short-circuit (always generate),
    (2) invalidates the cached DailyPlan FIRST (else recommend_today_ai's
        cache short-circuit would just hand back the old plan),
    (3) quota-gated (402 when exhausted).

    For an out-of-range baby the (B) guard inside recommend_today_ai fires
    -> canned plan, llm untouched -> no charge. The frontend hides the
    regenerate button for out-of-range babies, so this is a defensive no-op.
    """
    baby = _get_baby_or_404(session, user_id)
    acquire_quota_lock(session, user_id)  # serialize same-user quota check+write (TOCTOU)
    today = date.today()
    # Quota gate fires BEFORE invalidating/generating so an exhausted user
    # doesn't lose their cached plan on a 402.
    if today_call_count(session, user_id) >= settings.daily_free_calls:
        raise HTTPException(
            status_code=402,
            detail=f"今日 {settings.daily_free_calls} 次免费推荐已用完,明日 0:00 重置",
        )
    # Drop today's cached plan so recommend_today_ai generates a fresh one
    # (its internal cache short-circuit would otherwise return the old plan).
    invalidate_today_plan(session, baby.id, today)
    metered = MeteredLLM(llm)
    plan = recommend_today_ai(session, baby.id, today, metered)
    _record_usage(metered, user_id=user_id, baby_id=baby.id, scenario="today")
    remaining = max(0, settings.daily_free_calls - today_call_count(session, user_id))
    return {
        "meals": _meals_with_summary(session, plan),
        "llm_explanation": plan.llm_explanation,
        "remaining_free_calls": remaining,
    }


@router.post("/swap")
def swap(
    req: SwapRequest,
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
    llm: LLMService = Depends(get_llm_service),
):
    baby = _get_baby_or_404(session, user_id)
    acquire_quota_lock(session, user_id)  # serialize same-user quota check+write (TOCTOU)
    if today_call_count(session, user_id) >= settings.daily_free_calls:
        raise HTTPException(
            status_code=402,
            detail=f"今日 {settings.daily_free_calls} 次免费推荐已用完,明日 0:00 重置",
        )
    metered = MeteredLLM(llm)
    plan = recommend_swap_ai(
        session, baby.id, date.today(), req.meal, metered, req.exclude_recipe_id
    )
    _record_usage(metered, user_id=user_id, baby_id=baby.id, scenario="swap")
    remaining = max(0, settings.daily_free_calls - today_call_count(session, user_id))
    return {
        "meals": _meals_with_summary(session, plan),
        "llm_explanation": plan.llm_explanation,
        "remaining_free_calls": remaining,
    }


@router.post("/by-ingredients")
def by_ingredients(
    req: ByIngredientsRequest,
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
    llm: LLMService = Depends(get_llm_service),
):
    baby = _get_baby_or_404(session, user_id)
    acquire_quota_lock(session, user_id)  # serialize same-user quota check+write (TOCTOU)
    if today_call_count(session, user_id) >= settings.daily_free_calls:
        raise HTTPException(
            status_code=402,
            detail=f"今日 {settings.daily_free_calls} 次免费推荐已用完,明日 0:00 重置",
        )
    metered = MeteredLLM(llm)
    plan, missing = recommend_by_ingredients_ai(
        session, baby.id, date.today(), req.meal, req.ingredients, metered
    )
    _record_usage(
        metered, user_id=user_id, baby_id=baby.id, scenario="by_ingredients"
    )
    remaining = max(0, settings.daily_free_calls - today_call_count(session, user_id))
    return {
        "meals": _meals_with_summary(session, plan),
        "llm_explanation": plan.llm_explanation,
        "missing": missing,
        "remaining_free_calls": remaining,
    }
