from datetime import date
from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.llm.service import LLMError, LLMService
from app.models.enums import MealType
from app.models.plan import DailyPlan
from app.recommend.ai_prompt import (
    build_by_ingredients_prompt,
    build_prompt,
    build_swap_prompt,
    parse_response,
)
from app.recommend.context import build_profile
from app.recommend.guardrail import guardrail
from app.recommend.pipeline import _MEAL_ORDER, _recipes_of_meal
from app.recommend.scoring import sort_key
from app.recommend.rules_observation import one_new_allergen_rule
from app.rules.context import ResolvedRecipe
from app.rules.engine import filter_recipes

# Out-of-range canned explanations (spec §3.2). Babies <6mo or >24mo are
# outside the app's complementary-feeding window: we return an honest empty
# plan WITHOUT calling the LLM (so no quota charge — see recommend_today_ai).
_UNDER_6_MSG = "宝宝月龄较小,一般满 6 个月开始添加辅食,目前以奶类(母乳/配方奶)为主。"
_OVER_24_MSG = "宝宝已超过 6-24 月的辅食推荐月龄,本应用暂不覆盖更大月龄的食谱。"


def _call_with_retry(llm: LLMService, messages: list[dict]) -> dict | None:
    """One call + one retry on LLMError or parse-None. Returns parsed dict or None."""
    picks: Optional[dict] = None
    for _attempt in (1, 2):
        try:
            result = llm.call(messages)
            picks = parse_response(result.content)
            if picks is not None:
                break
        except LLMError:
            continue
    return picks


def recommend_today_ai(session: Session, baby_id: int, today: date, llm: LLMService) -> DailyPlan:
    existing = session.execute(
        select(DailyPlan).where(DailyPlan.baby_id == baby_id, DailyPlan.date == today)
    ).scalar_one_or_none()
    if existing is not None and existing.llm_explanation is not None:
        return existing

    profile = build_profile(session, baby_id, today)
    # Out-of-range short-circuit (spec §3.2): babies <6mo or >24mo are
    # outside the complementary-feeding window. Return an honest all-null plan
    # with a canned explanation WITHOUT calling the LLM — so the endpoint's
    # MeteredLLM.total_usage() stays None and _settle_usage refunds the
    # reserved quota slot (no charge for a guaranteed-empty result). The
    # canned plan is still cached (upsert existing or add new) so reloads
    # are free via the view-only path. swap/by-ingredients fall back through
    # here, then their own no-candidate branches handle the rest.
    if profile.age_months < 6 or profile.age_months > 24:
        canned = _UNDER_6_MSG if profile.age_months < 6 else _OVER_24_MSG
        meals = {mt.value: None for mt in _MEAL_ORDER}
        if existing is not None:
            existing.meals = meals
            existing.llm_explanation = canned
            plan = existing
        else:
            plan = DailyPlan(
                baby_id=baby_id, date=today, meals=meals, llm_explanation=canned
            )
            session.add(plan)
        session.flush()
        return plan  # llm untouched -> no charge
    ctx = profile.to_baby_context()

    candidates_per_meal = {}
    for meal_type in _MEAL_ORDER:
        rrs = [ResolvedRecipe(r, ings) for (r, ings) in _recipes_of_meal(session, meal_type)]
        allowed = filter_recipes(rrs, ctx)
        allowed = [rr for rr in allowed if not one_new_allergen_rule(rr, profile)]
        allowed.sort(key=lambda rr: sort_key(rr, profile))
        candidates_per_meal[meal_type.value] = allowed

    picks = _call_with_retry(llm, build_prompt(profile, candidates_per_meal))

    per_meal_picks = picks["choices"] if picks else {}
    summary = picks["summary"] if picks else None
    resolved = guardrail(per_meal_picks, candidates_per_meal, ctx, profile)

    meals = {}
    for meal, res in resolved.items():
        meals[meal] = {"recipe_id": res["recipe_id"]} if res["recipe_id"] is not None else None

    if existing is not None:
        existing.meals = meals
        existing.llm_explanation = summary
        plan = existing
    else:
        plan = DailyPlan(baby_id=baby_id, date=today, meals=meals, llm_explanation=summary)
        session.add(plan)
    session.flush()
    return plan


def recommend_swap_ai(session: Session, baby_id: int, today: date, meal: str,
                      llm: LLMService, exclude_recipe_id: int) -> DailyPlan:
    plan = session.execute(
        select(DailyPlan).where(DailyPlan.baby_id == baby_id, DailyPlan.date == today)
    ).scalar_one_or_none()
    if plan is None:
        plan = recommend_today_ai(session, baby_id, today, llm)

    profile = build_profile(session, baby_id, today)
    ctx = profile.to_baby_context()

    meal_type = MealType(meal)
    rrs = [ResolvedRecipe(r, ings) for (r, ings) in _recipes_of_meal(session, meal_type)]
    allowed = filter_recipes(rrs, ctx)
    allowed = [rr for rr in allowed if not one_new_allergen_rule(rr, profile)]
    allowed.sort(key=lambda rr: sort_key(rr, profile))
    candidates = [rr for rr in allowed if rr.recipe.id != exclude_recipe_id]

    if not candidates:
        return plan

    picks = _call_with_retry(llm, build_swap_prompt(profile, meal, candidates))
    resolved = guardrail(picks["choices"] if picks else {}, {meal: candidates}, ctx, profile)
    res = resolved[meal]
    if res["recipe_id"] is not None:
        # Reassign full dict (spread) so SQLAlchemy marks the JSON column dirty.
        # In-place `plan.meals[meal] = ...` is NOT detected by the default JSON type.
        plan.meals = {**plan.meals, meal: {"recipe_id": res["recipe_id"]}}
    session.flush()
    return plan


MAX_MISSING = 3   # by-ingredients soft cap: drop recipes needing > 3 additional ingredients


def recommend_by_ingredients_ai(session: Session, baby_id: int, today: date, meal: str,
                                user_ingredient_names: list[str], llm: LLMService
                                ) -> tuple[DailyPlan, list[str]]:
    user_set = set(user_ingredient_names)
    plan = session.execute(
        select(DailyPlan).where(DailyPlan.baby_id == baby_id, DailyPlan.date == today)
    ).scalar_one_or_none()
    if plan is None:
        plan = recommend_today_ai(session, baby_id, today, llm)

    profile = build_profile(session, baby_id, today)
    ctx = profile.to_baby_context()

    meal_type = MealType(meal)
    rrs = [ResolvedRecipe(r, ings) for (r, ings) in _recipes_of_meal(session, meal_type)]
    allowed = filter_recipes(rrs, ctx)
    allowed = [rr for rr in allowed if not one_new_allergen_rule(rr, profile)]

    # ingredient matching: rank by missing-count (minimize shopping), soft-cap > MAX_MISSING
    def missing_of(rr: ResolvedRecipe) -> list[str]:
        return [i.name for i in rr.ingredients if i.name not in user_set]

    candidates = [(rr, missing_of(rr)) for rr in allowed if len(missing_of(rr)) <= MAX_MISSING]
    candidates.sort(key=lambda pair: (len(pair[1]), sort_key(pair[0], profile)))
    candidate_rrs = [pair[0] for pair in candidates]

    if not candidate_rrs:
        return plan, []

    picks = _call_with_retry(
        llm, build_by_ingredients_prompt(profile, meal, candidate_rrs, user_set)
    )
    # IMPORTANT: pass per-meal choices dict (not the full {"choices":..., "summary":...}).
    resolved = guardrail(picks["choices"] if picks else {}, {meal: candidate_rrs}, ctx, profile)
    res = resolved[meal]
    if res["recipe_id"] is not None:
        # Reassign full dict (spread) so SQLAlchemy marks the JSON column dirty.
        # In-place `plan.meals[meal] = ...` is NOT detected by the default JSON type.
        plan.meals = {**plan.meals, meal: {"recipe_id": res["recipe_id"]}}
        missing = next(m for rr, m in candidates if rr.recipe.id == res["recipe_id"])
    else:
        missing = []
    session.flush()
    return plan, missing
