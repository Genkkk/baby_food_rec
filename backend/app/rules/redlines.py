from app.models.enums import ChokingHazardLevel, Texture
from app.rules.context import BabyContext, ResolvedRecipe, Violation

# 显式红线阈值(代码兜底,数据填错也拦得住)
HONEY = "蜂蜜"
SALT = "盐"
SUGAR = "糖"
HONEY_MIN_AGE = 12   # 蜂蜜 <12 月禁(肉毒杆菌)
SALT_MIN_AGE = 12    # 盐 <12 月不添加
SUGAR_MIN_AGE = 24   # 糖 <24 月禁

# 6–24 月全阶段禁(咖啡因)
CAFFEINE_INGREDIENTS = frozenset({"茶叶", "咖啡", "巧克力"})

# 任何月龄禁用(重金属/毒素/酒精)
FORBIDDEN_INGREDIENTS = frozenset({
    "鲨鱼", "剑鱼", "大金枪鱼", "河豚",
    "茶叶", "咖啡", "巧克力", "酒精",
})

# 高致敏组(渐进引入 + 首次少量观察)
HIGH_ALLERGEN_GROUPS = frozenset({"蛋", "花生", "鱼", "甲壳", "小麦", "大豆", "坚果", "牛奶"})

# needs_processing 食材仅可用于泥/糊质地(已磨碎形态)
SAFE_TEXTURES_FOR_PROCESSING = frozenset({Texture.puree, Texture.mash})


def age_rule(ing, ctx: BabyContext):
    if ctx.age_months < ing.min_age_months:
        return [Violation("age_under_min", "block",
                          f"{ing.name}需≥{ing.min_age_months}月,宝宝{ctx.age_months}月")]
    return []


def allergen_rule(ing, ctx: BabyContext):
    # 用户按食材名录入的过敏/忌口 → 名字命中即拦截
    if ing.name in (ctx.confirmed_allergens | ctx.avoidance):
        return [Violation("allergen_match", "block",
                          f"{ing.name}在宝宝过敏/忌口名单")]
    # 组别命中(按高致敏组录入)
    if ing.allergen_group and ing.allergen_group in (ctx.confirmed_allergens | ctx.avoidance):
        return [Violation("allergen_match", "block",
                          f"{ing.name}属{ing.allergen_group},在宝宝过敏/忌口名单")]
    return []


def recipe_age_range_rule(rr: ResolvedRecipe, ctx: BabyContext):
    r = rr.recipe
    if not (r.min_age <= ctx.age_months <= r.max_age):
        return [Violation("recipe_age_out_of_range", "block",
                          f"{r.name}适用{r.min_age}-{r.max_age}月,宝宝{ctx.age_months}月")]
    return []


def honey_rule(ing, ctx: BabyContext):
    if ing.name == HONEY and ctx.age_months < HONEY_MIN_AGE:
        return [Violation("honey_under_12m", "block", "蜂蜜<12月禁(肉毒杆菌风险)")]
    return []


def salt_sugar_rule(ing, ctx: BabyContext):
    if ing.name == SALT and ctx.age_months < SALT_MIN_AGE:
        return [Violation("salt_under_12m", "block", "盐<12月不添加")]
    if ing.name == SUGAR and ctx.age_months < SUGAR_MIN_AGE:
        return [Violation("sugar_under_24m", "block", "糖<24月禁")]
    return []


def caffeine_rule(ing, ctx: BabyContext):
    if ing.name in CAFFEINE_INGREDIENTS:
        return [Violation("caffeine_banned", "block", f"{ing.name}含咖啡因,6-24月全禁")]
    return []


def forbidden_ingredients_rule(ing, ctx: BabyContext):
    if ing.name in FORBIDDEN_INGREDIENTS:
        return [Violation("forbidden_ingredient", "block", f"{ing.name}在禁用食材名单")]
    return []


def choking_rule(rr: ResolvedRecipe, ctx: BabyContext):
    out = []
    for ing in rr.ingredients:
        if ing.choking_hazard_level == ChokingHazardLevel.forbidden:
            out.append(Violation("choking_forbidden", "block", f"{ing.name}为噎呛禁用食材"))
        elif ing.choking_hazard_level == ChokingHazardLevel.needs_processing and rr.recipe.texture not in SAFE_TEXTURES_FOR_PROCESSING:
            out.append(Violation("choking_needs_processing", "block",
                                 f"{ing.name}需磨碎,仅可用于泥/糊质地食谱"))
    return out


def new_high_allergen_rule(ing, ctx: BabyContext):
    if ing.allergen_group in HIGH_ALLERGEN_GROUPS and ing.id not in ctx.tried_ingredient_ids:
        return [Violation("new_high_allergen", "warn",
                          f"{ing.name}属高致敏组且未尝试过,首次少量·观察3天")]
    return []
