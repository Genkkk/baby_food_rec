"""覆盖测试:6-24 月龄 × 每个餐次至少 1 个候选食谱。

填补 breakfast 10-24 / lunch 19-24 / dinner 13-17 的覆盖空洞后,
每个 MealType × age(6..24) 经 `filter_recipes` 应至少留下 1 个候选。
"""
from sqlalchemy import select

from app.models.enums import MealType, Texture
from app.models.food import Recipe
from app.recommend.pipeline import _recipes_of_meal
from app.rules.context import BabyContext, ResolvedRecipe
from app.rules.engine import filter_recipes


def _candidates(session, meal_type: MealType, age: int) -> list[ResolvedRecipe]:
    pairs = _recipes_of_meal(session, meal_type)
    rrs = [ResolvedRecipe(r, ings) for (r, ings) in pairs]
    ctx = BabyContext(
        age_months=age,
        confirmed_allergens=frozenset(),
        avoidance=frozenset(),
    )
    return filter_recipes(rrs, ctx)


def test_every_meal_has_candidate_for_every_age_6_to_24(seed_data):
    """每个 MealType × 6..24 月龄至少 1 个候选;空则报具体 meal@age。"""
    failures: list[str] = []
    for meal in MealType:
        for age in range(6, 25):
            if not _candidates(seed_data, meal, age):
                failures.append(f"{meal.value} 无候选 @ {age} 月")
    assert not failures, "覆盖空洞:\n" + "\n".join(failures)


def _band_recipes(session, meal, min_a, max_a):
    return session.execute(
        select(Recipe).where(
            Recipe.meal_type == meal, Recipe.min_age == min_a, Recipe.max_age == max_a
        )
    ).scalars().all()


def test_band_6_9_has_4_per_meal_all_puree_and_rule_clean(seed_data):
    """6-9mo 批:每餐≥4 个食谱,全部 puree,全部有 source_note。"""
    for meal in MealType:
        rows = _band_recipes(seed_data, meal, 6, 9)
        assert len(rows) >= 4, f"6-9mo {meal.value} 仅 {len(rows)} 个,需≥4"
        for r in rows:
            assert r.texture == Texture.puree, f"{r.name} 非 puree(6-9mo 应为泥)"
            assert r.source_note, f"{r.name} 缺 source_note"


def test_band_9_12_has_5_per_meal_and_rule_clean(seed_data):
    """9-12mo 批:每餐≥5 个食谱,全部 mash/coarse(过渡颗粒感),全部有 source_note。"""
    for meal in MealType:
        rows = _band_recipes(seed_data, meal, 9, 12)
        assert len(rows) >= 5, f"9-12mo {meal.value} 仅 {len(rows)} 个,需≥5"
        for r in rows:
            assert r.texture in (Texture.mash, Texture.coarse), \
                f"{r.name} 质地 {r.texture.value} 不符 9-12mo(应为 mash/coarse)"
            assert r.source_note, f"{r.name} 缺 source_note"


def test_band_12_18_breakfast_lunch_7_and_rule_clean(seed_data):
    """12-18mo 批(早+午子任务):breakfast 与 lunch 各≥7 个,全部 coarse/chunk,全部有 source_note。"""
    for meal in (MealType.breakfast, MealType.lunch):
        rows = _band_recipes(seed_data, meal, 12, 18)
        assert len(rows) >= 7, f"12-18mo {meal.value} 仅 {len(rows)} 个,需≥7"
        for r in rows:
            assert r.texture in (Texture.coarse, Texture.chunk), \
                f"{r.name} 质地 {r.texture.value} 不符 12-18mo(应为 coarse/chunk)"
            assert r.source_note, f"{r.name} 缺 source_note"


def test_band_12_18_dinner_snack_7_and_rule_clean(seed_data):
    """12-18mo 批(晚+加餐子任务):dinner 与 snack 各≥7 个,全部 coarse/chunk,全部有 source_note。"""
    for meal in (MealType.dinner, MealType.snack):
        rows = _band_recipes(seed_data, meal, 12, 18)
        assert len(rows) >= 7, f"12-18mo {meal.value} 仅 {len(rows)} 个,需≥7"
        for r in rows:
            assert r.texture in (Texture.coarse, Texture.chunk), \
                f"{r.name} 质地 {r.texture.value} 不符 12-18mo(应为 coarse/chunk)"
            assert r.source_note, f"{r.name} 缺 source_note"


def test_band_18_24_breakfast_lunch_9_and_rule_clean(seed_data):
    """18-24mo 批(早+午子任务):breakfast 与 lunch 各≥9 个,全部 chunk,全部有 source_note。"""
    for meal in (MealType.breakfast, MealType.lunch):
        rows = _band_recipes(seed_data, meal, 18, 24)
        assert len(rows) >= 9, f"18-24mo {meal.value} 仅 {len(rows)} 个,需≥9"
        for r in rows:
            assert r.texture == Texture.chunk, f"{r.name} 非 chunk(18-24mo)"
            assert r.source_note, f"{r.name} 缺 source_note"


def test_band_18_24_dinner_snack_9_and_rule_clean(seed_data):
    """18-24mo 批(晚+加餐子任务):dinner 与 snack 各≥9 个,全部 chunk,全部有 source_note。"""
    for meal in (MealType.dinner, MealType.snack):
        rows = _band_recipes(seed_data, meal, 18, 24)
        assert len(rows) >= 9, f"18-24mo {meal.value} 仅 {len(rows)} 个,需≥9"
        for r in rows:
            assert r.texture == Texture.chunk, f"{r.name} 非 chunk(18-24mo)"
            assert r.source_note, f"{r.name} 缺 source_note"


def test_full_matrix_meets_targets(seed_data):
    """全矩阵覆盖:每个 (月龄段 × 餐次) 格至少 N 个食谱。

    聚合 T3–T6 各 band 的下限,确保全矩阵没有空洞:
        6-9mo  ≥4 / 9-12mo ≥5 / 12-18mo ≥7 / 18-24mo ≥9
    每 band × 4 个 MealType = 16 格全部达标。
    """
    targets = {(6, 9): 4, (9, 12): 5, (12, 18): 7, (18, 24): 9}
    for (a, b), need in targets.items():
        for meal in MealType:
            n = len(_band_recipes(seed_data, meal, a, b))
            assert n >= need, f"{a}-{b}mo {meal.value} {n} < {need}"
