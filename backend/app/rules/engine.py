from app.rules import redlines as R
from app.rules.context import BabyContext, ResolvedRecipe, Violation

_INGREDIENT_RULES = (
    R.age_rule,
    R.allergen_rule,
    R.honey_rule,
    R.salt_sugar_rule,
    R.caffeine_rule,
    R.forbidden_ingredients_rule,
    R.new_high_allergen_rule,
)
_RECIPE_RULES = (R.recipe_age_range_rule, R.choking_rule)


def ingredient_violations(ing, ctx: BabyContext) -> list[Violation]:
    return [v for rule in _INGREDIENT_RULES for v in rule(ing, ctx)]


def recipe_violations(rr: ResolvedRecipe, ctx: BabyContext) -> list[Violation]:
    out: list[Violation] = []
    for rule in _RECIPE_RULES:
        out.extend(rule(rr, ctx))
    for ing in rr.ingredients:
        out.extend(ingredient_violations(ing, ctx))
    return out


def is_recipe_allowed(rr: ResolvedRecipe, ctx: BabyContext) -> bool:
    return not any(v.severity == "block" for v in recipe_violations(rr, ctx))


def filter_recipes(items: list[ResolvedRecipe], ctx: BabyContext) -> list[ResolvedRecipe]:
    return [rr for rr in items if is_recipe_allowed(rr, ctx)]
