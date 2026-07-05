from app.models.food import Ingredient, Recipe
from app.rules import redlines as R
from app.rules.context import BabyContext, ResolvedRecipe, Violation

_BLOCK_INGREDIENT_RULES = (
    R.age_rule,
    R.honey_rule,
    R.salt_sugar_rule,
    R.caffeine_rule,
    R.forbidden_ingredients_rule,
)


def validate_recipe_structure(recipe: Recipe, ingredients: list[Ingredient]) -> list[Violation]:
    out: list[Violation] = []
    if recipe.min_age > recipe.max_age:
        out.append(Violation("min_age_gt_max_age", "block",
                             f"min_age({recipe.min_age})>max_age({recipe.max_age})"))
    # 噎呛:质地一致性(与月龄无关,纯结构检查),复用 choking_rule
    dummy_ctx = BabyContext(age_months=recipe.min_age, confirmed_allergens=frozenset(), avoidance=frozenset())
    out.extend(R.choking_rule(ResolvedRecipe(recipe, ingredients), dummy_ctx))
    # 在 recipe.min_age 下检查食材级硬规则(捕捉蜂蜜/盐糖/咖啡因/年龄矛盾)
    for ing in ingredients:
        for rule in _BLOCK_INGREDIENT_RULES:
            out.extend(rule(ing, dummy_ctx))
    return out
