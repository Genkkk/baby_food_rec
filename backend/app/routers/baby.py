from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.auth import get_current_user_id
from app.db.session import get_session
from app.domain.age import age_months
from app.models.account import Baby
from app.models.enums import AllergenType, PreferenceSentiment
from app.models.profile import BabyAllergen, BabyPreference, BabyTriedIngredient
from app.recommend.cache import invalidate_today_plan
from app.schemas import AllergenUpdate, BabyCreate, BabyUpdate, PreferenceUpdate

router = APIRouter(prefix="/api/baby", tags=["baby"])


def _get_or_404_baby(session: Session, user_id: int) -> Baby:
    baby = session.execute(
        select(Baby).where(Baby.user_id == user_id)
    ).scalars().first()
    if baby is None:
        raise HTTPException(status_code=404, detail="No baby found")
    return baby


def _baby_dict(baby: Baby) -> dict:
    return {
        "id": baby.id,
        "name": baby.name,
        "birth_date": baby.birth_date.isoformat(),
        "age_months": age_months(baby.birth_date),
        "gender": baby.gender,
    }


@router.post("")
def create_baby(
    req: BabyCreate,
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
):
    baby = Baby(
        user_id=user_id, name=req.name, birth_date=req.birth_date, gender=req.gender
    )
    session.add(baby)
    session.flush()
    return _baby_dict(baby)


@router.get("")
def get_baby(
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
):
    return _baby_dict(_get_or_404_baby(session, user_id))


@router.put("")
def update_baby(
    req: BabyUpdate,
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
):
    baby = _get_or_404_baby(session, user_id)
    # Capture old birth_date BEFORE mutation so we can detect a REAL change.
    # Age is the only recommendation-relevant field on this route; name/gender
    # edits must NOT invalidate the cached plan (no effect + would disrupt the
    # user's current day unnecessarily).
    old_birth_date = baby.birth_date
    if req.name is not None:
        baby.name = req.name
    if req.birth_date is not None:
        baby.birth_date = req.birth_date
    if req.gender is not None:
        baby.gender = req.gender
    if req.birth_date is not None and req.birth_date != old_birth_date:
        # Same session/transaction as the update — a failure rolls both back.
        invalidate_today_plan(session, baby.id)
    session.flush()
    return _baby_dict(baby)


@router.get("/allergens")
def get_allergens(
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
):
    baby = _get_or_404_baby(session, user_id)
    rows = session.execute(
        select(BabyAllergen).where(BabyAllergen.baby_id == baby.id)
    ).scalars().all()
    confirmed = [
        r.ingredient_or_group for r in rows if r.type == AllergenType.confirmed
    ]
    avoidance = [
        r.ingredient_or_group for r in rows if r.type == AllergenType.avoidance
    ]
    return {"confirmed": confirmed, "avoidance": avoidance}


@router.put("/allergens")
def put_allergens(
    req: AllergenUpdate,
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
):
    if set(req.confirmed) & set(req.avoidance):
        raise HTTPException(
            status_code=400, detail="confirmed and avoidance must be disjoint"
        )
    # Dedupe within each list (preserving order) to avoid IntegrityError on the
    # composite PK (baby_id, ingredient_or_group) when the same string appears
    # twice in the same list.
    confirmed = list(dict.fromkeys(req.confirmed))
    avoidance = list(dict.fromkeys(req.avoidance))
    baby = _get_or_404_baby(session, user_id)
    session.execute(delete(BabyAllergen).where(BabyAllergen.baby_id == baby.id))
    for group in confirmed:
        session.add(
            BabyAllergen(
                baby_id=baby.id,
                ingredient_or_group=group,
                type=AllergenType.confirmed,
            )
        )
    for group in avoidance:
        session.add(
            BabyAllergen(
                baby_id=baby.id,
                ingredient_or_group=group,
                type=AllergenType.avoidance,
            )
        )
    # Allergen domain changed — today's plan may contain now-forbidden
    # ingredients; invalidate so the next /today re-derives (allergen safety).
    # Same session/transaction as the update.
    invalidate_today_plan(session, baby.id)
    session.flush()
    return {"confirmed": confirmed, "avoidance": avoidance}


@router.get("/preferences")
def get_preferences(
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
):
    baby = _get_or_404_baby(session, user_id)
    rows = session.execute(
        select(BabyPreference).where(BabyPreference.baby_id == baby.id)
    ).scalars().all()
    liked = [r.target for r in rows if r.sentiment == PreferenceSentiment.like]
    disliked = [
        r.target for r in rows if r.sentiment == PreferenceSentiment.dislike
    ]
    return {"liked": liked, "disliked": disliked}


@router.put("/preferences")
def put_preferences(
    req: PreferenceUpdate,
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
):
    if set(req.liked) & set(req.disliked):
        raise HTTPException(
            status_code=400, detail="liked and disliked must be disjoint"
        )
    # Dedupe within each list (preserving order) — same rationale as
    # put_allergens, guarding the composite PK (baby_id, target).
    liked = list(dict.fromkeys(req.liked))
    disliked = list(dict.fromkeys(req.disliked))
    baby = _get_or_404_baby(session, user_id)
    session.execute(delete(BabyPreference).where(BabyPreference.baby_id == baby.id))
    for t in liked:
        session.add(
            BabyPreference(
                baby_id=baby.id,
                target=t,
                target_type="ingredient",
                sentiment=PreferenceSentiment.like,
            )
        )
    for t in disliked:
        session.add(
            BabyPreference(
                baby_id=baby.id,
                target=t,
                target_type="ingredient",
                sentiment=PreferenceSentiment.dislike,
            )
        )
    # liked/disliked affect the recommendation sort_key — invalidate so the
    # next /today reflects the new tastes. Same session/transaction as update.
    invalidate_today_plan(session, baby.id)
    session.flush()
    return {"liked": liked, "disliked": disliked}


@router.get("/tried-ingredients")
def get_tried_ingredients(
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
):
    baby = _get_or_404_baby(session, user_id)
    rows = session.execute(
        select(BabyTriedIngredient).where(BabyTriedIngredient.baby_id == baby.id)
    ).scalars().all()
    return [
        {
            "ingredient_id": r.ingredient_id,
            "first_tried_date": r.first_tried_date.isoformat(),
            "status": r.status.value,
        }
        for r in rows
    ]
