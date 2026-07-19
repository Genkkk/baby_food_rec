"""数据质量回归:总数、重名、食材组合雷同、营养 sanity、source_note。

锁定 T1–T7 全 102 食谱的数据质量兜底(spec §8):
- 总数 ≥100(spec 目标 ~100,允许超额以提升品种)
- 名称唯一
- 同 (min_age, max_age, meal_type) 格内任意两食谱食材集合 Jaccard < 0.6
- 营养合理:kcal ∈ [30, 320]、protein_g ∈ [0.2, 22](纯果/蔬泥蛋白可低至 ~0.3g)
- 每个食谱必须有 source_note(权威分层兜底)
"""
from collections import Counter
from itertools import combinations

from sqlalchemy import select

from app.models.enums import MealType
from app.models.food import Ingredient, Recipe, RecipeIngredient


def test_total_at_least_100_recipes(seed_data):
    n = seed_data.query(Recipe).count()
    assert n >= 100, f"期望 ≥100 个食谱,实际 {n}"


def test_names_unique(seed_data):
    names = [r.name for r in seed_data.query(Recipe).all()]
    dup = [k for k, v in Counter(names).items() if v > 1]
    assert not dup, f"重名食谱: {dup}"


def _ingredient_names(session, recipe: Recipe) -> set[str]:
    """Return the set of ingredient names linked to this recipe.

    `RecipeIngredient` has no relationship to `Ingredient` (only to `Recipe`),
    so resolve names via `ingredient_id`.
    """
    ing_ids = [ri.ingredient_id for ri in session.execute(
        select(RecipeIngredient).where(RecipeIngredient.recipe_id == recipe.id)
    ).scalars()]
    if not ing_ids:
        return set()
    return {
        i.name for i in session.execute(
            select(Ingredient).where(Ingredient.id.in_(ing_ids))
        ).scalars()
    }


def test_no_high_jaccard_within_cell(seed_data):
    """同 (月龄段 × 餐次) 格内,任意两食谱主食材集合 Jaccard < 0.6。

    跨格近似重复(variety)不强制 —— 例如 6-9mo breakfast 与 9-12mo breakfast
    共享食材是正常的年龄过渡,不算违规。
    """
    bands = [(6, 9), (9, 12), (12, 18), (18, 24)]
    for (a, b) in bands:
        for meal in MealType:
            rows = seed_data.query(Recipe).filter(
                Recipe.min_age == a, Recipe.max_age == b, Recipe.meal_type == meal
            ).all()
            sets = [_ingredient_names(seed_data, r) for r in rows]
            for s1, s2 in combinations(sets, 2):
                union = len(s1 | s2)
                if not union:
                    continue
                j = len(s1 & s2) / union
                assert j < 0.6, (
                    f"{(a, b)} {meal.value} 有食材组合高度雷同 Jaccard={j:.2f}"
                )


def test_nutrition_sanity(seed_data):
    """kcal ∈ [30, 320],protein_g ∈ [0.2, 22]。

    蛋白下限 0.2g:纯果/蔬泥(苹果泥、南瓜泥等)蛋白约 0.3–0.5g,
    0.5 会误标;0.2 给纯净食材留出合理空间。
    """
    for r in seed_data.query(Recipe).all():
        n = r.nutrition or {}
        kcal = n.get("kcal")
        pro = n.get("protein_g")
        assert kcal is not None and 30 <= kcal <= 320, f"{r.name} kcal={kcal} 越界"
        assert pro is not None and 0.2 <= pro <= 22, f"{r.name} protein_g={pro} 越界"


def test_every_recipe_has_source_note(seed_data):
    bad = [r.name for r in seed_data.query(Recipe).all() if not r.source_note]
    assert not bad, f"缺 source_note: {bad}"
