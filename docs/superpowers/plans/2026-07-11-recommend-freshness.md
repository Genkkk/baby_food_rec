# 推荐随档案保持新鲜 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`). **All subagents: opus**. 设计依据 `docs/superpowers/specs/2026-07-11-recommend-freshness-design.md`(根因 + A/B/C/D 设计 + 旅程考量)。

**Goal:** 今日推荐始终反映当前档案;越界宝宝诚实且不扣额度;给用户「重新搭配」掌控感。

**Architecture:** 后端:档案变更(birth_date/过敏/偏好)删今日 DailyPlan;越界(<6/>24)跳过 LLM 返回罐头;新增 `POST /today/regenerate`。前端:重新搭配按钮 + 越界文案出路 + 档案保存 toast。详见 spec。

**Tech Stack:** 后端 Python 3.11(`base/envs/py311/bin/python`)/ FastAPI / pytest(**必须在 `backend/` 跑**)。前端 Next 16 / Tailwind v4 / Vitest。

## Global Constraints

- **All subagents: opus。** pytest 从 `backend/` 跑;`ALL_PROXY`/`all_proxy` 先 unset。
- DeepSeek key 只在 `backend/.env`(gitignored),永不进 commit。
- 不回归:GET /today 的 view-only、3 次/天配额、advisory lock、swap/by-ingredients 生成语义、journey-ux 的诚实空态 + 全局面度。
- 保留暖品牌 / IA / emoji;commits 本地未 push。
- 不改 LLM 提示词、不扩目录到 >24 月。

---

## Task 1: 后端 - 档案变更失效今日缓存(spec A)

**Files:** `app/recommend/cache.py`(新,helper)、`app/routers/baby.py`(挂钩 PUT /api/baby + /allergens + /preferences)、`tests/routers/test_baby_routes.py`(或对应测试)。

**Interfaces:** Produces `invalidate_today_plan(session, baby_id, today) -> None`(删 `DailyPlan(baby_id, today)`)。Consumes `DailyPlan` 模型。

- [ ] **Step 1: helper** —— 新 `app/recommend/cache.py`:
```python
from datetime import date
from sqlalchemy import delete
from sqlalchemy.orm import Session
from app.models.plan import DailyPlan

def invalidate_today_plan(session: Session, baby_id: int, today: date | None = None) -> None:
    """删该宝宝今日的 DailyPlan,使下次 GET /today 按当前档案重新生成。"""
    today = today or date.today()
    session.execute(delete(DailyPlan).where(DailyPlan.baby_id == baby_id, DailyPlan.date == today))
```
- [ ] **Step 2: 挂钩 `app/routers/baby.py`**:
  - `update_baby`(PUT /api/baby):读旧 `baby.birth_date`;update 后,**仅当 `req.birth_date` 与旧值不同**(实变)→ `invalidate_today_plan(session, baby.id)`。name/gender 变更不触发。注意与 update 同事务(该 router 用同一 session 提交)。
  - `put_allergens`(PUT /api/baby/allergens):成功写后 → `invalidate_today_plan(session, baby_id)`(baby_id 从依赖/查询拿)。
  - `put_preferences`(PUT /api/baby/preferences):同上。
  - 读现有 router 确认 baby_id 如何取得(依赖或 `get_current_user_id` → 查 baby)。
- [ ] **Step 3: 测试**(`tests/routers/test_baby_routes.py`,参照既有模式):
  - PUT baby 改 birth_date → 今日 `DailyPlan` 被删(先 seed 一个今日 plan,PUT 后查不存在)。
  - PUT baby 改 name(不改 birth_date)→ 今日 plan **仍在**。
  - PUT allergens / PUT preferences → 今日 plan 被删。
- [ ] **Step 4: 全量 + commit**:`cd backend && unset ALL_PROXY all_proxy && /opt/homebrew/Caskroom/miniconda/base/envs/py311/bin/python -m pytest` → 绿。`git add backend/app/recommend/cache.py backend/app/routers/baby.py backend/tests` → `git commit -m "feat(recommend): invalidate today's plan on profile change (birth_date/allergens/preferences)"`。

---

## Task 2: 后端 - 越界跳过 LLM + 重新搭配端点(spec B + C)

**Files:** `app/recommend/ai_pipeline.py`(越界短路)、`app/routers/recommend.py`(POST /today/regenerate)、`app/recommend/cache.py`(import invalidate)、`tests/routers/test_recommend_routes.py`。

- [ ] **Step 1: 越界短路**(`recommend_today_ai`,build candidates 之前):
  - `profile = build_profile(...)`(已存在);之后加:
  ```python
  if profile.age_months < 6 or profile.age_months > 24:
      canned = _UNDER_6_MSG if profile.age_months < 6 else _OVER_24_MSG
      meals = {mt.value: None for mt in _MEAL_ORDER}
      if existing is not None:
          existing.meals, existing.llm_explanation = meals, canned
          plan = existing
      else:
          plan = DailyPlan(baby_id=baby_id, date=today, meals=meals, llm_explanation=canned)
          session.add(plan)
      session.flush()
      return plan   # 未调 llm → endpoint 的 _record_usage 见 usage=None → 不扣费
  ```
  - 文案常量(spec §3.2)。注意:本函数签名 `recommend_today_ai(session, baby_id, today, llm)` —— 越界分支不碰 `llm`。
- [ ] **Step 2: `POST /today/regenerate`**(`app/routers/recommend.py`):照 spec §3.3。`acquire_quota_lock` → 402 检查 → `invalidate_today_plan(session, baby.id, date.today())` → `MeteredLLM` → `recommend_today_ai` → `_record_usage` → 返回 meals/explanation/remaining(同 GET 形状)。import `invalidate_today_plan`。
- [ ] **Step 3: 测试**(`test_recommend_routes.py`):
  - 越界 <6(用 age_months 推 birth_date)/ >24:`GET /today` → 全空 + 罐头文案 + `remaining`==daily(未扣)+ `len(mock.calls)==0` + ledger 无新行。
  - regenerate in-range:200 + 新 meals + `remaining`=daily-1;mock 被调一次。
  - regenerate 耗尽(count=daily):402 + 未生成。
  - regenerate 越界:罐头 + 不扣费(mock 未调、remaining 不变)。
- [ ] **Step 4: 全量 + commit**:`pytest` 绿。`git add backend/app/recommend/ai_pipeline.py backend/app/routers/recommend.py backend/tests` → `git commit -m "feat(recommend): skip LLM for out-of-range babies + POST /today/regenerate"`。

---

## Task 3: 前端 - 重新搭配按钮 + 越界文案出路 + 档案 toast(spec C+D)

**Files:** `lib/api.ts`(`regenerateToday`)、`app/(app)/page.tsx`(按钮 + 越界隐藏)、`components/today/meal-card.tsx`(不动,除非)、`components/profile/profile-edit.tsx`(toast)、对应测试。

- [ ] **Step 1: `api.regenerateToday()`**:`POST /api/recommend/today/regenerate` → `RecommendResponse`。
- [ ] **Step 2: 今日页「重新搭配」按钮**(`TodayContent`,「今日餐次」标题行右侧):RefreshCw 图标 + 文案;点击 → `setRegenerating` → `api.regenerateToday()` → `setMeals/setExplanation/quota.setRemaining(res.remaining_free_calls)`;402 → `toast('今日额度已用完,明日再试','error')` + `quota.setRemaining(0)`;loading 态(disabled + spinner)。**隐藏条件**:`allMealsNull && (ageMonths<6 || ageMonths>24)`(用现有 `ageMonths`/`allMealsNull`)。
- [ ] **Step 3: `NoMealsToday` >24 出路**:`>24` 分支,在 explanation 之后加一行「若月龄填写有误,可在档案中修改出生日期」(链接 `/profile`);`<6` 分支不变。
- [ ] **Step 4: profile toast**:`profile-edit.tsx` 三段保存成功 toast「已保存」→「已保存,推荐将按新档案更新」。
- [ ] **Step 5: 测试 + build + commit**:今日页:按钮 in-range 显示/越界隐藏、点击 regenerate 刷新、402 toast;NoMealsToday >24 出路;profile toast。`npm test` + `npm run build` 绿。`git commit -m "feat(frontend): regenerate-today button + out-of-range edit hint + profile-updated toast"`。

---

## Task 4: final review + 旅程 E2E + finish

- [ ] **Step 1: 整支 review**(opus)over `6ac2540..HEAD`。
- [ ] **Step 2: Live E2E**(双断点,真 DeepSeek):
  - >24 月宝宝 → 今日诚实(>24 文案 + 出路);改出生日期到月龄内 → 回今日 **出现 4 餐**(A)。
  - <6 月宝宝 → 今日罐头诚实 + **额度未扣**(remaining 仍 3)+ 瞬时(B)。
  - in-range 宝宝点「重新搭配」→ 换一批 + 额度 -1;额度耗尽后点 → toast(C)。
  - 档案过敏/偏好改完 → 回今日按新档案刷新(含过敏安全);profile toast 文案(D)。
  - view-only(耗尽 reload 仍可看)不回归。
- [ ] **Step 3: finish**(默认本地合并 main);确认无 `sk-` 进 commit。

---

## DoD

- 档案变更(birth_date/过敏/偏好)→ 今日按新档案刷新;name/gender/feedback 不触发。
- 越界(<6/>24)→ 罐头诚实 + 不扣额度 + 瞬时。
- 「重新搭配今日」按钮:in-range 可用(扣 1)/ 耗尽 402 / 越界隐藏。
- >24 文案出路(改出生日期)+ 档案保存 toast。
- view-only / 3 次配额 / advisory lock / swap·by-ingredients 不回归;`pytest`+`npm test`+`build` 绿;key 不入库;commits 本地未 push。
