from datetime import date
import logging

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import decode_token, get_current_user, get_current_user_id  # get_current_user_id 保留给其他 router
from app.billing.membership import daily_quota_for_tier, effective_tier
from app.billing.quota import refund_quota_slot, reserve_quota_slot, today_usage_count
from app.config import settings
from app.credits import record_credit_deduction
from app.db.session import SessionLocal, get_session
from app.llm.openai_adapter import OpenAICompatAdapter
from app.llm.scripted import ScriptedLLM
from app.llm.service import LLMService
from app.llm.usage_recorder import MeteredLLM
from app.models.account import Baby, User
from app.models.enums import MembershipTier
from app.models.plan import DailyPlan
from app.ratelimit import rate_limit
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


# 限流 key:优先从 Authorization 头解码出 user_id(同一用户跨设备统一计数),
# token 缺失/失效 → 回退客户端 IP(host)。Depends 顺序放在 user 之前,即便
# 未鉴权请求(如 token 过期)也能按 IP 限流,避免未登录刷接口绕过限额。
def _recommend_key(request) -> str:
    payload = decode_token(request.headers.get("authorization", "").removeprefix("Bearer "))
    if isinstance(payload, dict) and payload.get("user_id") is not None:
        return f"u:{payload['user_id']}"
    return f"ip:{request.client.host if request.client else '?'}"


_recommend_rate_limit = rate_limit(
    key=_recommend_key,
    max_calls=settings.recommend_rate_max_per_window,
    window_seconds=settings.recommend_rate_window_seconds,
)


def _get_baby_or_404(session: Session, user_id: int) -> Baby:
    baby = session.execute(
        select(Baby).where(Baby.user_id == user_id)
    ).scalars().first()
    if baby is None:
        raise HTTPException(404, "No baby found")
    return baby


def _settle_usage(
    metered: MeteredLLM, session: Session, *, user_id: int, baby_id: int, scenario: str,
) -> None:
    """真实 LLM → 写 ledger(独立会话,best-effort);degrade(无 usage)→ 减回额度槽,
    保留'不成功不扣'。ledger 仍用独立 SessionLocal,失败不影响推荐。"""
    usage = metered.total_usage()
    if usage is None:
        refund_quota_slot(session, user_id)   # degrade:把预留的槽还回去(同事务)
        return
    ledger = SessionLocal()
    try:
        record_credit_deduction(
            ledger, user_id=user_id, baby_id=baby_id, scenario=scenario,
            model=settings.llm_model, usage=usage,
        )
        ledger.commit()
    except Exception:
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


def _remaining_today(session: Session, user: User) -> int:
    cap = daily_quota_for_tier(effective_tier(user))
    return max(0, cap - today_usage_count(session, user.id))


def _quota_exhausted_detail(tier: MembershipTier) -> str:
    if tier == MembershipTier.vip:
        return f"今日 {settings.vip_daily_calls} 次会员额度已用完,明日 0:00 重置"
    return f"今日 {settings.daily_free_calls} 次免费推荐已用完,明日 0:00 重置"


@router.get("/today")
def get_today(
    _rl: None = Depends(_recommend_rate_limit),
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
    llm: LLMService = Depends(get_llm_service),
):
    baby = _get_baby_or_404(session, user.id)
    today = date.today()
    # VIEW-ONLY:命中今日缓存 = 纯读,不计额、不调 LLM。用户即便额度耗尽
    # 仍能查看已生成的计划(包括 rule-degrade 计划和 out-of-range 的空计划)。
    cached = session.execute(
        select(DailyPlan).where(DailyPlan.baby_id == baby.id, DailyPlan.date == today)
    ).scalar_one_or_none()
    if cached is not None:
        remaining = _remaining_today(session, user)
        return {
            "meals": _meals_with_summary(session, cached),
            "llm_explanation": cached.llm_explanation,
            "tier": effective_tier(user).value,
            "remaining_today": remaining,
            "remaining_free_calls": remaining,  # 兼容旧前端
        }
    tier = effective_tier(user)
    if not reserve_quota_slot(session, user.id, daily_quota_for_tier(tier)):
        raise HTTPException(status_code=402, detail=_quota_exhausted_detail(tier))
    metered = MeteredLLM(llm)
    plan = recommend_today_ai(session, baby.id, today, metered)
    _settle_usage(metered, session, user_id=user.id, baby_id=baby.id, scenario="today")
    remaining = _remaining_today(session, user)
    return {
        "meals": _meals_with_summary(session, plan),
        "llm_explanation": plan.llm_explanation,
        "tier": tier.value,
        "remaining_today": remaining,
        "remaining_free_calls": remaining,
    }


@router.post("/today/regenerate")
def regenerate_today(
    _rl: None = Depends(_recommend_rate_limit),
    user: User = Depends(get_current_user),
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
    baby = _get_baby_or_404(session, user.id)
    today = date.today()
    tier = effective_tier(user)
    # 配额门在 invalidate 之前:超额(402)不清掉缓存计划。
    if not reserve_quota_slot(session, user.id, daily_quota_for_tier(tier)):
        raise HTTPException(status_code=402, detail=_quota_exhausted_detail(tier))
    # Drop today's cached plan so recommend_today_ai generates a fresh one
    # (its internal cache short-circuit would otherwise return the old plan).
    invalidate_today_plan(session, baby.id, today)
    metered = MeteredLLM(llm)
    plan = recommend_today_ai(session, baby.id, today, metered)
    _settle_usage(metered, session, user_id=user.id, baby_id=baby.id, scenario="today")
    remaining = _remaining_today(session, user)
    return {
        "meals": _meals_with_summary(session, plan),
        "llm_explanation": plan.llm_explanation,
        "tier": tier.value,
        "remaining_today": remaining,
        "remaining_free_calls": remaining,
    }


@router.post("/swap")
def swap(
    req: SwapRequest,
    _rl: None = Depends(_recommend_rate_limit),
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
    llm: LLMService = Depends(get_llm_service),
):
    baby = _get_baby_or_404(session, user.id)
    tier = effective_tier(user)
    if not reserve_quota_slot(session, user.id, daily_quota_for_tier(tier)):
        raise HTTPException(status_code=402, detail=_quota_exhausted_detail(tier))
    metered = MeteredLLM(llm)
    plan = recommend_swap_ai(
        session, baby.id, date.today(), req.meal, metered, req.exclude_recipe_id
    )
    _settle_usage(metered, session, user_id=user.id, baby_id=baby.id, scenario="swap")
    remaining = _remaining_today(session, user)
    return {
        "meals": _meals_with_summary(session, plan),
        "llm_explanation": plan.llm_explanation,
        "tier": tier.value,
        "remaining_today": remaining,
        "remaining_free_calls": remaining,
    }


@router.post("/by-ingredients")
def by_ingredients(
    req: ByIngredientsRequest,
    _rl: None = Depends(_recommend_rate_limit),
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
    llm: LLMService = Depends(get_llm_service),
):
    baby = _get_baby_or_404(session, user.id)
    tier = effective_tier(user)
    # 功能门禁:按食材生成 = VIP 专属(免费可预览/选材,前端拦;后端 403 兜底)。
    if tier == MembershipTier.free:
        raise HTTPException(status_code=403, detail="按食材搭配为会员专享功能,开通会员即可使用")
    if not reserve_quota_slot(session, user.id, daily_quota_for_tier(tier)):
        raise HTTPException(status_code=402, detail=_quota_exhausted_detail(tier))
    metered = MeteredLLM(llm)
    plan, missing = recommend_by_ingredients_ai(
        session, baby.id, date.today(), req.meal, req.ingredients, metered
    )
    _settle_usage(metered, session, user_id=user.id, baby_id=baby.id, scenario="by_ingredients")
    remaining = _remaining_today(session, user)
    return {
        "meals": _meals_with_summary(session, plan),
        "llm_explanation": plan.llm_explanation,
        "missing": missing,
        "tier": tier.value,
        "remaining_today": remaining,
        "remaining_free_calls": remaining,
    }
