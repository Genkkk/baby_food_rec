from datetime import date
from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.llm.service import LLMError, LLMService
from app.models.plan import DailyPlan
from app.recommend.ai_prompt import build_prompt, parse_response
from app.recommend.context import build_profile
from app.recommend.guardrail import guardrail
from app.recommend.pipeline import _MEAL_ORDER, _recipes_of_meal
from app.recommend.scoring import sort_key
from app.recommend.rules_observation import one_new_allergen_rule
from app.rules.context import ResolvedRecipe
from app.rules.engine import filter_recipes


def recommend_today_ai(session: Session, baby_id: int, today: date, llm: LLMService) -> DailyPlan:
    existing = session.execute(
        select(DailyPlan).where(DailyPlan.baby_id == baby_id, DailyPlan.date == today)
    ).scalar_one_or_none()
    if existing is not None and existing.llm_explanation is not None:
        return existing

    profile = build_profile(session, baby_id, today)
    ctx = profile.to_baby_context()

    candidates_per_meal = {}
    for meal_type in _MEAL_ORDER:
        rrs = [ResolvedRecipe(r, ings) for (r, ings) in _recipes_of_meal(session, meal_type)]
        allowed = filter_recipes(rrs, ctx)
        allowed = [rr for rr in allowed if not one_new_allergen_rule(rr, profile)]
        allowed.sort(key=lambda rr: sort_key(rr, profile))
        candidates_per_meal[meal_type.value] = allowed

    picks: Optional[dict] = None
    for _attempt in (1, 2):
        try:
            raw = llm.call(build_prompt(profile, candidates_per_meal))
            picks = parse_response(raw)
            if picks is not None:
                break
        except LLMError:
            continue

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
