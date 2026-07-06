from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user_id
from app.db.session import get_session
from app.llm.mock import MockLLMService
from app.llm.service import LLMService
from app.models.account import Baby
from app.recommend.ai_pipeline import (
    recommend_by_ingredients_ai, recommend_swap_ai, recommend_today_ai,
)
from app.schemas import ByIngredientsRequest, SwapRequest

router = APIRouter(prefix="/api/recommend", tags=["recommend"])

# dev singleton: always-fail mock → degrades to rule-based (sort_key top-1)
_mock_llm = MockLLMService([])


def get_llm_service() -> LLMService:
    return _mock_llm


def _get_baby_or_404(session: Session, user_id: int) -> Baby:
    baby = session.execute(
        select(Baby).where(Baby.user_id == user_id)
    ).scalars().first()
    if baby is None:
        raise HTTPException(404, "No baby found")
    return baby


@router.get("/today")
def get_today(
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
    llm: LLMService = Depends(get_llm_service),
):
    baby = _get_baby_or_404(session, user_id)
    plan = recommend_today_ai(session, baby.id, date.today(), llm)
    return {"meals": plan.meals, "llm_explanation": plan.llm_explanation}


@router.post("/swap")
def swap(
    req: SwapRequest,
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
    llm: LLMService = Depends(get_llm_service),
):
    baby = _get_baby_or_404(session, user_id)
    plan = recommend_swap_ai(session, baby.id, date.today(), req.meal, llm, req.exclude_recipe_id)
    return {"meals": plan.meals, "llm_explanation": plan.llm_explanation}


@router.post("/by-ingredients")
def by_ingredients(
    req: ByIngredientsRequest,
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
    llm: LLMService = Depends(get_llm_service),
):
    baby = _get_baby_or_404(session, user_id)
    plan, missing = recommend_by_ingredients_ai(
        session, baby.id, date.today(), req.meal, req.ingredients, llm
    )
    return {"meals": plan.meals, "llm_explanation": plan.llm_explanation, "missing": missing}
