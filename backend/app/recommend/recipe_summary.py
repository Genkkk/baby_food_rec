from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.food import Recipe


def recipe_summaries(session: Session, recipe_ids: list[int]) -> dict[int, dict]:
    """Lightweight recipe info for display. Unknown ids are skipped (not errors)."""
    if not recipe_ids:
        return {}
    rows = session.execute(
        select(Recipe).where(Recipe.id.in_(recipe_ids))
    ).scalars().all()
    return {
        r.id: {
            "recipe_id": r.id,
            "name": r.name,
            "texture": r.texture.value if r.texture else None,
            "prep_min": r.prep_min,
            "cook_min": r.cook_min,
            "tags": list(r.tags or []),
        }
        for r in rows
    }
