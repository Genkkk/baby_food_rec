from datetime import date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user_id
from app.db.session import get_session
from app.models.account import Baby
from app.models.enums import (
    AllergenType, FeedbackRating, FeedbackStatus,
    PreferenceSentiment, PreferenceTargetType, TriedStatus,
)
from app.models.food import Ingredient, Recipe, RecipeIngredient
from app.models.plan import MealFeedback
from app.models.profile import BabyAllergen, BabyPreference, BabyTriedIngredient
from app.rules.redlines import HIGH_ALLERGEN_GROUPS
from app.schemas import FeedbackRequest

router = APIRouter(prefix="/api", tags=["feedback"])


@router.post("/feedback")
def submit_feedback(
    req: FeedbackRequest,
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
):
    baby = session.execute(
        select(Baby).where(Baby.user_id == user_id)
    ).scalars().first()
    if baby is None:
        raise HTTPException(404, "No baby found")

    # create MealFeedback
    fb = MealFeedback(
        baby_id=baby.id, recipe_id=req.recipe_id, date=date.today(),
        status=req.status, rating=req.rating, note=req.note,
        daily_plan_id=req.daily_plan_id,
    )
    session.add(fb)

    tried_new = []
    # if ate/partially: write tried_ingredients for new ingredients
    if req.status in ("ate", "partially"):
        recipe_ingredients = session.execute(
            select(RecipeIngredient).where(RecipeIngredient.recipe_id == req.recipe_id)
        ).scalars().all()
        ing_ids = [ri.ingredient_id for ri in recipe_ingredients]
        existing_tried = {
            t.ingredient_id for t in session.execute(
                select(BabyTriedIngredient).where(BabyTriedIngredient.baby_id == baby.id)
            ).scalars().all()
        }
        for ing_id in ing_ids:
            if ing_id in existing_tried:
                continue
            ingredient = session.get(Ingredient, ing_id)
            is_high_allergen = ingredient.allergen_group in HIGH_ALLERGEN_GROUPS
            session.add(BabyTriedIngredient(
                baby_id=baby.id, ingredient_id=ing_id,
                first_tried_date=date.today(),
                status=TriedStatus.observing_3d if is_high_allergen else TriedStatus.cleared,
            ))
            tried_new.append(ingredient.name)

    # preference update
    preferences_updated = False
    if req.rating in ("love", "dislike"):
        sentiment = PreferenceSentiment.like if req.rating == "love" else PreferenceSentiment.dislike
        score = 1.0 if req.rating == "love" else -1.0
        recipe = session.get(Recipe, req.recipe_id)
        target = recipe.name if recipe else str(req.recipe_id)
        existing_pref = session.execute(
            select(BabyPreference).where(
                BabyPreference.baby_id == baby.id, BabyPreference.target == target,
                BabyPreference.target_type == PreferenceTargetType.recipe,
            )
        ).scalars().first()
        if existing_pref:
            existing_pref.sentiment = sentiment
            existing_pref.score = score
        else:
            session.add(BabyPreference(
                baby_id=baby.id, target=target, target_type=PreferenceTargetType.recipe,
                sentiment=sentiment, score=score,
            ))
        preferences_updated = True

    session.flush()
    return {"feedback_id": fb.id, "tried_new": tried_new, "preferences_updated": preferences_updated}
