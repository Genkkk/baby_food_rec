from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user_id
from app.db.session import get_session
from app.models.food import Ingredient

router = APIRouter(prefix="/api/ingredients", tags=["ingredients"])


@router.get("")
def list_ingredients(
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
):
    rows = (
        session.execute(select(Ingredient).order_by(Ingredient.category, Ingredient.id))
        .scalars()
        .all()
    )
    return [
        {
            "id": r.id,
            "name": r.name,
            "category": r.category,
            "allergen_group": r.allergen_group,
        }
        for r in rows
    ]
