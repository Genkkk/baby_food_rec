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


def build_prompt(profile: BabyProfile, candidates_per_meal: dict) -> list[dict]:
    tried = profile.tried_ingredient_ids
    pools = {}
    for meal, rrs in candidates_per_meal.items():
        pools[meal] = [
            {
                "recipe_id": rr.recipe.id,
                "name": rr.recipe.name,
                "tags": list(rr.recipe.tags or []),
                "ingredients": [i.name for i in rr.ingredients],
                "含新高致敏": any(
                    i.allergen_group in HIGH_ALLERGEN_GROUPS and i.id not in tried
                    for i in rr.ingredients
                ),
            }
            for rr in rrs
        ]
    user = json.dumps(
        {
            "宝宝": {
                "月龄": profile.age_months,
                "过敏忌口": sorted(profile.confirmed_allergens | profile.avoidance),
                "已尝试食材id": sorted(tried),
                "观察中高致敏食材id": profile.observing_ingredient_id,
                "近7天吃过或拒绝的食谱id": sorted(profile.recent_recipe_ids),
                "喜好": sorted(profile.liked_targets),
                "厌恶": sorted(profile.disliked_targets),
            },
            "各餐候选池": pools,
        },
        ensure_ascii=False,
    )
    return [{"role": "system", "content": _SYSTEM}, {"role": "user", "content": user}]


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
