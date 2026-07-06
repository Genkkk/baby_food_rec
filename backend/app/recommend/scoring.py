from typing import TYPE_CHECKING

from app.rules.context import ResolvedRecipe

if TYPE_CHECKING:
    from app.recommend.context import BabyProfile


def _targets(rr: ResolvedRecipe) -> set[str]:
    names = {ing.name for ing in rr.ingredients}
    return names | set(rr.recipe.tags or [])


def sort_key(rr: ResolvedRecipe, profile: "BabyProfile") -> tuple:
    targets = _targets(rr)
    disliked_hit = 1 if targets & profile.disliked_targets else 0
    has_observing = (
        profile.observing_ingredient_id is not None
        and profile.observing_ingredient_id in {ing.id for ing in rr.ingredients}
    )
    in_recent = 1 if rr.recipe.id in profile.recent_recipe_ids else 0
    liked_hit = 1 if targets & profile.liked_targets else 0
    return (disliked_hit, not has_observing, in_recent, not liked_hit)
