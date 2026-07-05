from app.rules.context import ResolvedRecipe, Violation
from app.rules.redlines import HIGH_ALLERGEN_GROUPS

OBSERVATION_AGE_CEILING = 12


def one_new_allergen_rule(rr: ResolvedRecipe, profile) -> list[Violation]:
    if profile.age_months > OBSERVATION_AGE_CEILING:
        return []
    if profile.observing_ingredient_id is None:
        return []
    x = profile.observing_ingredient_id
    for ing in rr.ingredients:
        is_high_allergen = ing.allergen_group in HIGH_ALLERGEN_GROUPS
        is_new = ing.id not in profile.tried_ingredient_ids
        is_other = ing.id != x
        if is_high_allergen and is_new and is_other:
            return [Violation(
                rule="second_new_allergen_during_observation",
                severity="block",
                reason=f"{ing.name}是新高致敏食材,小月龄观察期内一次只能引入一种",
            )]
    return []
