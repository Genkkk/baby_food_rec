import json
import re

from app.recommend.context import BabyProfile
from app.rules.context import ResolvedRecipe
from app.rules.redlines import HIGH_ALLERGEN_GROUPS

_SYSTEM = (
    "你是资深婴幼儿辅食营养师。根据宝宝画像,从每餐候选食谱池里选一道,并简短说明理由。"
    "硬性要求:只能从候选池的 recipe_id 里选,不得编造或跨餐;严格输出 JSON:"
    '{"choices":{"breakfast":{"recipe_id":int,"reason":"≤30字"},'
    '"lunch":{...},"dinner":{...},"snack":{...}},"summary":"一句话全天搭配思路"}。'
    "某餐候选池为空时,该餐 choices 留空(null)。"
)

_OBSERVING_HINT = (
    "如果宝宝画像里有'观察中高致敏食材id',优先选含该食材的候选食谱,帮助完成3天观察期。"
)

_SWAP_SYSTEM = (
    "你是资深婴幼儿辅食营养师。已排除宝宝刚被换掉的那道,请从候选池里为指定餐次重新选一道,"
    "考虑宝宝偏好与近期不重复。严格输出 JSON:"
    '{"choices":{"<meal>":{"recipe_id":int,"reason":"≤30字"}},"summary":"一句话"}。'
)

_BY_INGREDIENTS_SYSTEM = (
    "你是资深婴幼儿辅食营养师。用户手头有一些食材,请从候选池里为指定餐次选一道,"
    "优先'需补买的食材尽量少 + 适合宝宝';候选条目里的 missing 是该食谱还缺的食材。严格输出 JSON:"
    '{"choices":{"<meal>":{"recipe_id":int,"reason":"≤30字"}},"summary":"一句话"}。'
)


def _baby_entry(profile: BabyProfile) -> dict:
    return {
        "月龄": profile.age_months,
        "过敏忌口": sorted(profile.confirmed_allergens | profile.avoidance),
        "已尝试食材id": sorted(profile.tried_ingredient_ids),
        "观察中高致敏食材id": profile.observing_ingredient_id,
        "近7天吃过或拒绝的食谱id": sorted(profile.recent_recipe_ids),
        "喜好": sorted(profile.liked_targets),
        "厌恶": sorted(profile.disliked_targets),
    }


def _candidate_entry(rr: ResolvedRecipe, profile: BabyProfile, user_ingredients=None) -> dict:
    entry = {
        "recipe_id": rr.recipe.id,
        "name": rr.recipe.name,
        "tags": list(rr.recipe.tags or []),
        "ingredients": [i.name for i in rr.ingredients],
        "含新高致敏": any(
            i.allergen_group in HIGH_ALLERGEN_GROUPS and i.id not in profile.tried_ingredient_ids
            for i in rr.ingredients
        ),
    }
    if user_ingredients is not None:
        entry["missing"] = [i.name for i in rr.ingredients if i.name not in user_ingredients]
    return entry


def build_prompt(profile: BabyProfile, candidates_per_meal: dict) -> list[dict]:
    pools = {
        meal: [_candidate_entry(rr, profile) for rr in rrs]
        for meal, rrs in candidates_per_meal.items()
    }
    user = json.dumps(
        {"宝宝": _baby_entry(profile), "各餐候选池": pools},
        ensure_ascii=False,
    )
    system = _SYSTEM
    if profile.observing_ingredient_id is not None:
        system = system + _OBSERVING_HINT
    return [{"role": "system", "content": system}, {"role": "user", "content": user}]


def build_swap_prompt(profile: BabyProfile, meal: str, candidates: list) -> list[dict]:
    user = json.dumps(
        {"宝宝": _baby_entry(profile), "餐次": meal,
         "候选池": [_candidate_entry(rr, profile) for rr in candidates]},
        ensure_ascii=False,
    )
    return [{"role": "system", "content": _SWAP_SYSTEM}, {"role": "user", "content": user}]


def build_by_ingredients_prompt(profile: BabyProfile, meal: str, candidates: list,
                                user_ingredients: set) -> list[dict]:
    user = json.dumps(
        {"宝宝": _baby_entry(profile), "餐次": meal, "用户拥有的食材": sorted(user_ingredients),
         "候选池": [_candidate_entry(rr, profile, user_ingredients) for rr in candidates]},
        ensure_ascii=False,
    )
    return [{"role": "system", "content": _BY_INGREDIENTS_SYSTEM}, {"role": "user", "content": user}]


def parse_response(text: str) -> dict | None:
    m = re.search(r"\{.*\}", text, re.DOTALL)
    if not m:
        return None
    try:
        data = json.loads(m.group(0))
    except ValueError:
        return None
    if not isinstance(data, dict):
        return None
    choices = data.get("choices")
    summary = data.get("summary")
    if not isinstance(choices, dict) or not isinstance(summary, str):
        return None
    cleaned = {}
    for meal, pick in choices.items():
        if pick is None:
            cleaned[meal] = None
            continue
        if not isinstance(pick, dict):
            return None
        rid = pick.get("recipe_id")
        reason = pick.get("reason")
        if not isinstance(rid, int) or not isinstance(reason, str):
            return None
        cleaned[meal] = {"recipe_id": rid, "reason": reason}
    return {"choices": cleaned, "summary": summary}
