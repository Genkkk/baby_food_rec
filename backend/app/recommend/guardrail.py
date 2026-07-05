from app.recommend.context import BabyProfile
from app.recommend.rules_observation import one_new_allergen_rule
from app.rules.context import BabyContext, ResolvedRecipe
from app.rules.engine import is_recipe_allowed


def guardrail(per_meal_picks: dict, candidates_per_meal: dict, ctx: BabyContext, profile: BabyProfile) -> dict:
    out = {}
    for meal, rrs in candidates_per_meal.items():
        if not rrs:
            out[meal] = {"recipe_id": None, "reason": None, "degraded": False}
            continue
        top1 = rrs[0].recipe.id
        pick = per_meal_picks.get(meal)
        by_id = {rr.recipe.id: rr for rr in rrs}
        if pick is None or pick["recipe_id"] not in by_id:
            out[meal] = {"recipe_id": top1, "reason": None, "degraded": True}
            continue
        chosen = by_id[pick["recipe_id"]]
        allowed = is_recipe_allowed(chosen, ctx) and not one_new_allergen_rule(chosen, profile)
        if allowed:
            out[meal] = {"recipe_id": chosen.recipe.id, "reason": pick["reason"], "degraded": False}
        else:
            out[meal] = {"recipe_id": top1, "reason": None, "degraded": True}
    return out
