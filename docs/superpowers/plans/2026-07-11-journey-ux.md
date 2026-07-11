# 新手旅程 UX 修复 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) tracking. **All subagents: opus**. 设计依据见 `docs/superpowers/specs/2026-07-11-journey-ux-design.md`(根因 + 三层+view-only 设计)。

**Goal:** 让新宝宝(尤其月龄在覆盖外/边缘)在今日页得到诚实反馈而非「晚点再来看」;额度全页面可见;月龄内 4 餐无空缺;额度耗尽仍可查看今日已生成方案。

**Architecture:** 后端补 5 个 seed 食谱 + 新增 `GET /api/credits/remaining` + `get_today` view-only 修复;前端 `QuotaProvider` 常驻额度 + 今日页诚实空态。详见 spec。

**Tech Stack:** 后端 Python 3.11(`base/envs/py311/bin/python`)/ FastAPI / pytest(**pytest 必须在 `backend/` 跑**)。前端 Next 16 / Tailwind v4 CSS-first / Vitest。

## Global Constraints

- **All subagents: opus。**
- 后端 pytest 从 `backend/` 跑(根目录会假失败);`ALL_PROXY`/`all_proxy` 先 unset。
- DeepSeek key 只在 `backend/.env`(gitignored),永不进 commit;`git check-ignore` 确认。
- 新食谱**只用现有 20 个食材**,必须过 `validate_recipe_structure`。
- 3 个推荐端点的「生成」语义不变;只 `get_today` 加 view-only 缓存优先。
- 保留暖品牌 / IA / emoji;commits 本地未 push。
- 不改 LLM 提示词、计费模型(3 次/天、402、advisory lock 不变)。

---

## Task 1: 后端 - 补食谱目录(填平 6–24 全覆盖)

**Files:** `backend/app/seed/data/recipes.json`(改,+5)、`backend/tests/seed/test_recipe_coverage.py`(新)。

**Interfaces:** 产出 5 个新食谱(下表),使每个 `meal_type × 6–24 月龄` ≥1 候选。`python -m app.seed` 幂等 upsert。

- [ ] **Step 1: 追加 5 食谱到 `recipes.json`**(在数组末尾,逗号正确)。每个字段完整(steps/portions_by_age/nutrition/prep_min/cook_min/source_note/tags/ingredients),格式与现有一致。内容:

```json
{
  "name": "蛋黄胡萝卜粥",
  "min_age": 9, "max_age": 12, "texture": "mash", "meal_type": "breakfast",
  "steps": ["大米淘洗加6倍水煮成软粥","胡萝卜去皮切薄片上锅蒸10分钟至软烂","熟蛋黄取半个压碎","将蛋黄碎、胡萝卜泥拌入软粥搅匀","晾至室温喂食"],
  "portions_by_age": {"9": "大米30g+蛋黄半个+胡萝卜20g", "10": "大米40g+蛋黄半个+胡萝卜25g", "11": "大米50g+蛋黄1个+胡萝卜30g"},
  "nutrition": {"kcal": 120, "protein_g": 6, "carb_g": 22, "iron_mg": 1.5, "vit_a_ug": 300},
  "prep_min": 8, "cook_min": 25,
  "source_note": "参考中国营养学会《中国居民膳食指南(2022)》婴儿喂养指南;9月龄起以软粥过渡颗粒感",
  "tags": ["补铁", "易消化", "蔬菜蛋搭配", "过渡质地"],
  "ingredients": [{"name": "大米", "amount": "40", "unit": "g"}, {"name": "蛋黄", "amount": "1个", "unit": "个"}, {"name": "胡萝卜", "amount": "25", "unit": "g"}]
},
{
  "name": "鸡肉菠菜粥",
  "min_age": 12, "max_age": 18, "texture": "coarse", "meal_type": "breakfast",
  "steps": ["鸡胸肉去筋切小丁,冷水下锅焯去血沫","换水煮15分钟至熟透","菠菜焯水去草酸,切成碎末","大米淘洗加5倍水煮软粥","加入鸡肉丁、菠菜末同煮3分钟,轻压保留颗粒感"],
  "portions_by_age": {"12": "大米40g+鸡肉30g+菠菜20g", "14": "大米50g+鸡肉40g+菠菜25g", "16": "大米60g+鸡肉50g+菠菜30g"},
  "nutrition": {"kcal": 140, "protein_g": 11, "carb_g": 20, "iron_mg": 1.6, "folate_ug": 60},
  "prep_min": 10, "cook_min": 22,
  "source_note": "参考中国营养学会《中国居民膳食指南(2022)》幼儿喂养指南;菠菜焯水去草酸助铁吸收",
  "tags": ["高蛋白", "补铁", "蔬菜肉搭配", "咀嚼练习"],
  "ingredients": [{"name": "大米", "amount": "50", "unit": "g"}, {"name": "鸡肉", "amount": "40", "unit": "g"}, {"name": "菠菜", "amount": "25", "unit": "g"}]
},
{
  "name": "蛋黄蔬菜软饼",
  "min_age": 18, "max_age": 24, "texture": "chunk", "meal_type": "breakfast",
  "steps": ["胡萝卜去皮切极小丁(约3mm),蒸8分钟至软","熟蛋黄1个压碎,加温水搅匀","小麦粉过筛入蛋黄液,搅成可流动稀面糊","拌入胡萝卜丁","不粘锅小火摊成小软饼,两面各煎2分钟至熟,切小块"],
  "portions_by_age": {"18": "小麦粉40g+蛋黄1个+胡萝卜30g", "20": "小麦粉50g+蛋黄1个+胡萝卜30g", "22": "小麦粉60g+蛋黄1个+胡萝卜40g"},
  "nutrition": {"kcal": 160, "protein_g": 7, "carb_g": 26, "fat_g": 3, "vit_a_ug": 350},
  "prep_min": 10, "cook_min": 8,
  "source_note": "参考中国营养学会《中国居民膳食指南(2022)》幼儿喂养指南;手指食物锻炼自主进食与咀嚼;含麸质,适合已适应小麦者",
  "tags": ["咀嚼练习", "手指食物", "补铁", "块状", "含麸质"],
  "ingredients": [{"name": "小麦粉", "amount": "50", "unit": "g"}, {"name": "蛋黄", "amount": "1个", "unit": "个"}, {"name": "胡萝卜", "amount": "30", "unit": "g"}]
},
{
  "name": "猪肉西兰花软饭",
  "min_age": 18, "max_age": 24, "texture": "chunk", "meal_type": "lunch",
  "steps": ["大米淘洗加适量水煮成比平常略软的饭","瘦猪肉去筋切小丁,冷水焯去血沫","换少量水煮肉10分钟至软","西兰花掰小朵焯水,切成豌豆大碎粒","把肉丁、西兰花碎拌入软饭,加一勺肉汤稍煮收汁,晾至温凉"],
  "portions_by_age": {"18": "大米50g+猪肉40g+西兰花30g", "20": "大米60g+猪肉50g+西兰花40g", "22": "大米70g+猪肉60g+西兰花40g"},
  "nutrition": {"kcal": 200, "protein_g": 14, "carb_g": 30, "fat_g": 4, "vit_c_mg": 25, "iron_mg": 1.2},
  "prep_min": 12, "cook_min": 22,
  "source_note": "参考中国营养学会《中国居民膳食指南(2022)》幼儿喂养指南;软饭过渡,蔬菜肉搭配补维C",
  "tags": ["咀嚼练习", "高蛋白", "蔬菜肉搭配", "块状"],
  "ingredients": [{"name": "大米", "amount": "60", "unit": "g"}, {"name": "猪肉", "amount": "50", "unit": "g"}, {"name": "西兰花", "amount": "40", "unit": "g"}]
},
{
  "name": "鳕鱼蔬菜粥",
  "min_age": 12, "max_age": 18, "texture": "coarse", "meal_type": "dinner",
  "steps": ["鳕鱼解冻,仔细去骨去皮切小块,柠檬片腌5分钟去腥(用后弃)","大米淘洗加6倍水煮软粥","胡萝卜去皮切小丁,蒸8分钟至软","鳕鱼上锅蒸6分钟至熟透,确认无刺后压碎","粥内加入胡萝卜丁、鳕鱼碎同煮2分钟,保留颗粒感"],
  "portions_by_age": {"12": "大米40g+鳕鱼30g+胡萝卜25g", "14": "大米50g+鳕鱼40g+胡萝卜30g", "16": "大米60g+鳕鱼50g+胡萝卜30g"},
  "nutrition": {"kcal": 110, "protein_g": 10, "carb_g": 18, "iodine_ug": 45, "vit_a_ug": 350},
  "prep_min": 12, "cook_min": 20,
  "source_note": "参考中国营养学会《中国居民膳食指南(2022)》幼儿喂养指南;富碘优蛋白;已适应鱼类者食用,确认无刺",
  "tags": ["高蛋白", "补碘", "过渡质地", "脑发育"],
  "ingredients": [{"name": "大米", "amount": "50", "unit": "g"}, {"name": "鳕鱼", "amount": "40", "unit": "g"}, {"name": "胡萝卜", "amount": "30", "unit": "g"}]
}
```

- [ ] **Step 2: 重新 seed**(连库):`cd backend && unset ALL_PROXY all_proxy && /opt/homebrew/Caskroom/miniconda/base/envs/py311/bin/python -m app.seed` → 5 新食谱 upsert,无 rejected。
- [ ] **Step 3: 覆盖测试 (RED→GREEN)**:新 `tests/seed/test_recipe_coverage.py`:
```python
from app.models.enums import MealType
from app.rules.context import BabyContext, ResolvedRecipe
from app.rules.engine import filter_recipes
from app.recommend.context import build_profile  # noqa
from app.recommend.pipeline import _recipes_of_meal

def _candidates(session, meal_type, age):
    rrs = [ResolvedRecipe(r, ings) for (r, ings) in _recipes_of_meal(session, meal_type)]
    ctx = BabyContext(age_months=age, confirmed_allergens=frozenset(), avoidance=frozenset())
    return filter_recipes(rrs, ctx)

def test_every_meal_has_candidate_for_every_age_6_to_24(db_session):
    seeded = db_session  # conftest 已 seed
    for meal in MealType:
        for age in range(6, 25):
            assert _candidates(seeded, meal, age), f"{meal.value} 无候选 @ {age} 月"
```
(若 `_recipes_of_meal` 签名/导入有偏差,以实际为准;先跑 RED 确认缺哪几格,补食谱后 GREEN。)Run: `cd backend && unset ALL_PROXY all_proxy && /opt/homebrew/Caskroom/miniconda/base/envs/py311/bin/python -m pytest tests/seed/test_recipe_coverage.py -v`。
- [ ] **Step 4: 全量后端 + commit**:`pytest` 绿(222 + 新)。`git add backend/app/seed/data/recipes.json backend/tests/seed/test_recipe_coverage.py` → `git commit -m "feat(seed): add 5 recipes covering breakfast 9-24 + lunch/dinner gaps; coverage test"`。本地不 push。

---

## Task 2: 后端 - 额度层(view-only + /remaining 端点)

**Files:** `backend/app/routers/recommend.py`(`get_today` view-only)、`backend/app/routers/credits.py`(新)、`backend/app/main.py`(注册)、`backend/tests/routers/test_recommend_routes.py`(view-only 用例)、`backend/tests/routers/test_credits_routes.py`(新)。

- [ ] **Step 1: `get_today` view-only**(spec §3.6):import `DailyPlan`(如未导入);把缓存查询提到 402 之前。缓存命中 → 返回 `_meals_with_summary(session, cached)` + `cached.llm_explanation` + `remaining`;无缓存 → 走原 402→生成。`swap`/`by_ingredients` 不改。
- [ ] **Step 2: 新 `app/routers/credits.py`**(spec §3.2):
```python
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.auth import get_current_user_id
from app.config import settings
from app.credits import today_call_count
from app.db.session import get_session

router = APIRouter(prefix="/api/credits", tags=["credits"])

@router.get("/remaining")
def get_remaining(user_id: int = Depends(get_current_user_id), session: Session = Depends(get_session)):
    used = today_call_count(session, user_id)
    return {"remaining_free_calls": max(0, settings.daily_free_calls - used),
            "daily_free_calls": settings.daily_free_calls}
```
在 `app/main.py` `include_router`(参照其它 router 注册)。
- [ ] **Step 3: 测试**。
  - `test_recommend_routes.py` 加:① 额度耗尽(count=3)+ 今日有 plan → `GET /today` 200 + 缓存 meals + `remaining=0` + ScriptedLLM 未被调用 + ledger 无新行;② 耗尽 + 无 plan → 仍 402。(用现有 `_seed`/`_auth` + `CreditLedger` 造数;`db_session` 里造一个 `DailyPlan(baby_id=1, date=today, meals={...})`。)
  - 新 `test_credits_routes.py`:0 行→`remaining=daily`;N 行→`daily-N`。
- [ ] **Step 4: 全量 + commit**:`cd backend && unset ALL_PROXY all_proxy && /opt/homebrew/Caskroom/miniconda/base/envs/py311/bin/python -m pytest` → 绿。`git add backend/app/routers/recommend.py backend/app/routers/credits.py backend/app/main.py backend/tests` → `git commit -m "feat(credits): view-only today when quota exhausted + GET /api/credits/remaining"`。

---

## Task 3: 前端 - 全局额度(QuotaProvider + 常驻指示器)

**Files:** `frontend/lib/quota-context.tsx`(新)、`frontend/lib/quota-context.test.tsx`(新)、`frontend/lib/api.ts`(`getRemaining` 若需)、`frontend/components/nav/top-header.tsx`、`frontend/components/nav/bottom-nav.tsx`、`frontend/app/(app)/layout.tsx`(挂 Provider)、`frontend/app/(app)/page.tsx`(移除 hero chip + 响应同步)、`frontend/app/(app)/by-ingredients/page.tsx`(响应同步)。

**Interfaces:** `QuotaProvider` 挂载 `GET /api/credits/remaining` → state `{remaining, daily, loading}`;`useQuota()` → `{remaining, daily, loading, setRemaining(n), refresh()}`。

- [ ] **Step 1: `lib/quota-context.tsx`**:`"use client"`;挂载时 fetch `/api/credits/remaining`(经 `api.getRemaining()`);token 变化重取(参照 `use-baby.ts` 的 token-gate + inflight dedupe 思路);暴露 `setRemaining(n)`(同步用)+ `refresh()`。
- [ ] **Step 2: api 客户端**:在 `lib/api.ts` 加 `getRemaining()` → `apiFetch("/api/credits/remaining")`(返回 `{remaining_free_calls, daily_free_calls}`)。
- [ ] **Step 3: 挂 Provider**:`(app)/layout.tsx` 在 `BabyProvider` 内、`AppShell` 外包一层 `<QuotaProvider>`(auth 门内,token 就绪后再取)。
- [ ] **Step 4: 桌面指示器**:`top-header.tsx` nav 旁加 `今日剩余 N 次` chip(读 `useQuota`);N=0 → 琥珀 + title「明日 0:00 重置」。
- [ ] **Step 5: 移动指示器**:`bottom-nav.tsx` 上方加固定细条(`fixed bottom-[3.75rem]` 之类,在 nav 之上),内容同 chip;`AppShell` 的 `pb-28` 视需要顺延避免遮挡。
- [ ] **Step 6: 移除 today hero chip + 响应同步**:`page.tsx` 删 `RemainingCallsChip` 及其 `remaining` 局部态(改读 `useQuota`);today/swap 成功后 `quota.setRemaining(res.remaining_free_calls)`;402 → `setRemaining(0)`。`by-ingredients/page.tsx` 同步同理。
- [ ] **Step 7: 测试 + build + commit**:`quota-context.test.tsx`(挂载 fetch / setRemaining / token 变化);`npm test` + `npm run build` 绿。`git commit -m "feat(frontend): global QuotaProvider + persistent remaining-calls indicator"`。

---

## Task 4: 前端 - 诚实空态 + 单空位文案 + 建档提示

**Files:** `frontend/app/(app)/page.tsx`(NoMealsToday + 去 EmptyState 早返回)、`frontend/components/today/meal-card.tsx`(单空位文案)、`frontend/components/profile/create-baby-form.tsx`(<6 月提示)、对应测试。

- [ ] **Step 1: today 页**:`ready` 态统一进 `TodayContent`;删 `if (MEALS.every(...)) return <EmptyState/>` 早返回。`TodayContent` 内 `allMealsNull` → 渲染 `<NoMealsToday ageMonths={baby?.age_months} explanation={explanation}/>`(替代 4 空卡);否则渲染 4 卡网格。hero 永远渲染。`NoMealsToday` 文案按 ageMonths 分流(spec §3.4),暖色块视觉沿用旧 EmptyState;把 LLM explanation 作正文。
- [ ] **Step 2: 单空位**:`meal-card.tsx` `NullMealBody`「今日暂无推荐」→「该餐暂无可搭配食谱」。
- [ ] **Step 3: 建档 <6 月提示**:`create-baby-form.tsx` 越界提示里,`months < 6` 时追加「宝宝还没到加辅食的月龄,可以先熟悉界面」。
- [ ] **Step 4: 测试 + build + commit**:更新 today 页测试(全空态断言 NoMealsToday + explanation 渲染,不再断言旧 EmptyState 文案;断言 hero/额度仍可见);单空位文案;建档提示。`npm test` + `npm run build` 绿。`git commit -m "feat(frontend): honest no-meals state + slot copy + <6mo onboarding hint"`。

---

## Task 5: final review + 旅程 E2E + finish

- [ ] **Step 1: 整支 review**(opus)over `main..HEAD`(base = 本分支起点 `45263d0`)。
- [ ] **Step 2: Live E2E**(双断点,真 DeepSeek):新建 **2 月龄**宝宝 → 今日:诚实「宝宝还小」+ LLM 解释 + 额度可见;新建 **8/14/20 月**宝宝 → 今日 4 餐齐全(覆盖修复);连调 3 次 → 第 4 次 **today reload 仍返回已有方案**(view-only),换一个/按食材 → 402;额度在 profile/by-ingredients/各态均可见并同步。
- [ ] **Step 3: finish**(默认本地合并 main);确认无 `sk-` 进 commit。

---

## DoD

- 月龄内(6–24)每餐次×月龄 ≥1 候选(覆盖测试);seed_validate 全过。
- `get_today` 缓存优先 → 额度耗尽可查看今日已有方案;无缓存才 402。`GET /api/credits/remaining` 可用。
- 额度全页面/全态可见(顶栏/底栏常驻);today hero chip 移除。
- 全空态诚实(按月龄分流 + LLM 解释);单空位诚实;建档 <6 月提示。
- `pytest`(后端)+ `npm test`+`npm run build`(前端)全绿;DeepSeek key 不入库;commits 本地未 push。
