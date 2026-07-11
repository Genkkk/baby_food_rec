# 新手旅程 UX 修复 设计文档

> **状态**:根因已确认(已用 API 复现),设计待评审
> **日期**:2026-07-11
> **触发**:用户亲自跑旅程后发现两个问题 —— ① 新宝宝进今日页显示「智能搭配还没准备好,晚点再来看看吧」;② 全程看不到账户剩余额度。
> **关系**:P5/计费 已完成后的体验修复。不阻塞 P6。

---

## 1. 目标与范围

让一个**刚建档的新宝宝**(尤其是月龄在食谱覆盖之外/边缘的)在今日页得到**诚实、有用**的反馈,而不是误导性的「晚点再来看」;并让**剩余免费额度**在任何页面/状态下都可见。

### 1.1 交付(三层)

**A. 后端 - 补食谱目录覆盖**:`seed/data/recipes.json` 新增 5 个食谱,填平月龄内(6–24 月)每个餐次的覆盖空缺(详见 §3.1),使任一 6–24 月宝宝都至少有 1 个候选。

**B. 后端 - 额度查询端点**:`GET /api/credits/remaining` → `{remaining_free_calls, daily_free_calls}`,供前端常驻指示器轮询/初始化。

**C. 前端 - 诚实空态 + 全局面度可见性**:
  - 今日页「4 餐全空」时,不再 `return <EmptyState/>` 丢弃解释;改为照常渲染 header(含额度)+ 把 LLM 解释作为「为什么没有搭配」的正文,文案诚实(如「宝宝还小,暂未到加辅食的月龄」)。
  - 单餐空位文案从「今日暂无推荐」改为诚实的「该餐暂无可搭配食谱」。
  - 额度指示器从「只在 today 的 TodayContent」提为**全局常驻**(桌面顶栏 + 移动底部导航上方细条),任何页面/状态可见。

**D. 后端 - 额度耗尽仍可查看已有推荐**:`get_today` 先查今日 `DailyPlan` 缓存,**有缓存就返回(只读、不调 LLM、不扣费),无缓存才走 402→生成**。这样额度用完后 reload 今日页仍能看到已生成的方案;402 只拦「生成新内容」(首次生成 / 换一个 / 按食材找),不拦「查看」。(详见 §3.6)

### 1.2 不做(YAGNI)
- 不改 LLM 提示词/管线逻辑(LLM 对 <6 月已给出正确解释,只是被前端丢了)。
- 不改计费/配额模型(仍是 3 次/天、402、advisory lock)。
- 不阻止 <6 / >24 月建档(产品决策:允许,靠诚实文案管理预期)。
- 不做支付/套餐/按 token 计费(P6+)。
- 食材表不再扩充(新食谱只用现有 20 个食材)。

---

## 2. 根因(已确认)

### 2.1 新宝宝 → 4 餐全空
`recipe_age_range_rule`(`app/rules/redlines.py:47`):宝宝月龄不在 `[recipe.min_age, recipe.max_age]` → 该食谱被 block。seed 目录覆盖:

| 餐类 | 覆盖月龄 | 月龄内空缺 |
|---|---|---|
| 早餐 | **仅 6–9** | 10–24 全无 |
| 午餐 | 6–18 | 19–24 空 |
| 晚餐 | 6–9、9–12、18–24 | **13–17 空** |
| 加餐 | 6–24 | — |

→ **<6 月 / >24 月**宝宝 4 餐全空(全空触发 EmptyState);**10–17 月**宝宝早餐空(单格空态)。

**复现证据**(API,2026-07-11):2 月龄宝宝 `GET /api/recommend/today` →
`meals={breakfast:null,lunch:null,dinner:null,snack:null}`、`remaining_free_calls=2`、`llm_explanation="2月龄宝宝尚未添加辅食,仅以母乳或配方奶为主,无需安排三餐和加餐。"`。**LLM 解释正确但被前端丢弃**。

### 2.2 看不到额度
`RemainingCallsChip` 只在 `app/(app)/page.tsx` 的 `TodayContent` 内;而 `meals 全空` / error / no-baby / quota-exhausted 各态都在 `TodayContent` 之前 `return`;profile / by-ingredients / login 页无额度组件。→ 落在这些页/态时额度不可见。

---

## 3. 设计

### 3.1 后端 - 补食谱(5 个,只用现有食材,填平 6–24 全覆盖)

| 新食谱 | 餐次 | 月龄 | 质地 | 食材 | 填补空缺 |
|---|---|---|---|---|---|
| 蛋黄胡萝卜粥 | breakfast | 9–12 | mash | 大米+蛋黄+胡萝卜 | 早餐 9–12 |
| 鸡肉菠菜粥 | breakfast | 12–18 | coarse | 大米+鸡肉+菠菜 | 早餐 12–18 |
| 蛋黄蔬菜软饼 | breakfast | 18–24 | chunk | 小麦粉+蛋黄+胡萝卜 | 早餐 18–24 |
| 猪肉西兰花软饭 | lunch | 18–24 | chunk | 大米+猪肉+西兰花 | 午餐 18–24 |
| 鳕鱼蔬菜粥 | dinner | 12–18 | coarse | 大米+鳕鱼+胡萝卜 | 晚餐 13–17 |

补齐后覆盖(每个 餐次×月龄段 ≥1):
- breakfast:6–9(现有3)、9–12、12–18、18–24 ✓
- lunch:6–9、9–12、12–18、18–24 ✓
- dinner:6–9、9–12、12–18、18–24 ✓
- snack:6–24(现有) ✓

**约束**:
- 只引用 `ingredients.json` 已有食材;所有食材 `min_age_months ≤ 食谱 min_age`(R1 用 6 月食材入 9 月谱,合规;R5 鳕鱼 6 月,入 12 月谱,合规)。
- 必须过 `validate_recipe_structure`(age_rule / recipe_age_range_rule / choking / honey·salt·sugar / min_age≤max_age)。新食谱不含蜂蜜/盐/糖,无 choking 食材。
- 字段完整:`steps / portions_by_age / nutrition / prep_min / cook_min / source_note / tags`,与现有食谱同格式(JSON)。`source_note` 注明参考《中国居民膳食指南(2022)》。
- **覆盖测试**:新增 `tests/seed/test_recipe_coverage.py` —— 断言对每个 `meal_type`,6–24 月的每个月龄(步长 1)至少有 1 个候选(跑 `filter_recipes` 用对应 age 的 dummy ctx)。防止以后又出现空缺。

**重新 seed**:`python -m app.seed`(脚本 upsert,已有食谱按 name 幂等)。

### 3.2 后端 - 额度查询端点

新增 `app/routers/credits.py`:
```python
router = APIRouter(prefix="/api/credits", tags=["credits"])

@router.get("/remaining")
def get_remaining(user_id=Depends(get_current_user_id), session=Depends(get_session)):
    used = today_call_count(session, user_id)
    return {"remaining_free_calls": max(0, settings.daily_free_calls - used),
            "daily_free_calls": settings.daily_free_calls}
```
- 复用 `today_call_count`(DB-side CURRENT_DATE,与配额判断同源)。
- **不加 advisory lock**(只读计数,不与扣费竞争;配额竞态已在 recommend 端点处理)。
- 在 `app/main.py` 注册 router。
- 测试:`tests/routers/test_credits_routes.py` —— 0 行→remaining=daily;N 行→daily-N;跨日不计(沿用 today_call_count 的语义)。

### 3.3 前端 - 全局额度(QuotaProvider + 常驻指示器)

**`lib/quota-context.tsx`**:`QuotaProvider`(挂在 `(app)/layout` 内,`BabyProvider` 之后)+ `useQuota()`。挂载时 `GET /api/credits/remaining` 初始化;暴露 `{remaining, daily, loading, setRemaining(n), refresh()}`。
- `setRemaining(n)`:today/swap/by-ingredients 收到响应的 `remaining_free_calls` 后直接同步(免额外请求)。
- `refresh()`:退避用(如反馈后、窗口重聚焦)。
- token 变化(登录/登出)时重新初始化。

**常驻指示器**:
- 桌面:`components/nav/top-header.tsx` 右侧 nav 旁加 `今日剩余 N 次` chip(读 `useQuota`)。
- 移动:`components/nav/bottom-nav.tsx` 上方加一条细状态条 `今日剩余 N 次`(`fixed`,`bottom-nav` 之上,`pb` 顺延)。N=0 → 暖琥珀色 + 「明日 0:00 重置」(沿用现有 exhausted 词汇)。
- today hero 的 `RemainingCallsChip` **移除**(避免与常驻指示器重复;额度由常驻 chrome 统一显示)。

**响应同步**:today/swap/by-ingredients 在响应后 `quota.setRemaining(res.remaining_free_calls)`;402 时 `quota.setRemaining(0)`。

### 3.4 前端 - 诚实的「无搭配」态

`app/(app)/page.tsx`:
- 删除「全空 → `return <EmptyState/>`」早返回。`ready` 态统一进 `TodayContent`,`TodayContent` 内:
  - 永远渲染 hero(日期 + 标题 + AI 解释 inset)。
  - `allMealsNull = MEALS.every(m => !meals[m.key])`:
    - true → 渲染 `<NoMealsToday ageMonths={babyAge} explanation={explanation} />`(替代 4 张空卡)。文案见下。
    - false → 渲染 4 卡网格(单空卡用诚实文案)。
- `NoMealsToday` 文案(基于 `baby.age_months`,从 `useBabyCtx` 取):
  - `<6`:「宝宝还小,满 6 个月再开始添加辅食哦」+ explanation。
  - `>24`:「宝宝已超过辅食推荐月龄(6–24 月)」+ explanation。
  - 其它(防御性,补齐后罕见):「今天暂时没有为宝宝生成合适搭配」+ explanation。
  - 不再用「晚点再来看看」这类暗示临时的误导文案。视觉沿用现有空态的暖色块。
- `MealCard` 单空位 `NullMealBody` 文案:「今日暂无推荐」→「**该餐暂无可搭配食谱**」(诚实,不暗示临时)。

### 3.5 建档表单(轻量,可选,含在本轮)
`create-baby-form.tsx`:出生日期算出月龄后,若 `<6` 月,在越界提示里追加一句「宝宝还没到加辅食的月龄,可以先熟悉界面」(不阻断建档,只管理预期)。

### 3.6 后端 - 额度耗尽可查看已有推荐(view-only 路径)

**现状问题**:`get_today` 里 `if today_call_count >= daily_free_calls: raise 402` 在 `recommend_today_ai` **之前**。但 `recommend_today_ai` 本身有 `DailyPlan` 缓存命中短路(返回已有 plan,不调 LLM、不扣费)。402 在前 → **额度耗尽后连 reload 查看今日已生成的方案都被 402 挡掉**。

**修法**(`app/routers/recommend.py` `get_today`):把缓存检查提到 402 之前。
```python
baby = _get_baby_or_404(session, user_id)
acquire_quota_lock(session, user_id)
today = date.today()
# VIEW-ONLY:今日已有 plan 就直接返回(不调 LLM、不扣费)。额度只拦「生成新内容」。
cached = session.execute(
    select(DailyPlan).where(DailyPlan.baby_id == baby.id, DailyPlan.date == today)
).scalar_one_or_none()
if cached is not None:
    return {
        "meals": _meals_with_summary(session, cached),
        "llm_explanation": cached.llm_explanation,
        "remaining_free_calls": max(0, settings.daily_free_calls - today_call_count(session, user_id)),
    }
# 无缓存 → 生成新方案,额度拦在这里。
if today_call_count(session, user_id) >= settings.daily_free_calls:
    raise HTTPException(status_code=402, detail=f"今日 {settings.daily_free_calls} 次免费推荐已用完,明日 0:00 重置")
metered = MeteredLLM(llm)
plan = recommend_today_ai(session, baby.id, today, metered)
_record_usage(metered, user_id=user_id, baby_id=baby.id, scenario="today")
return {...}  # 同现有
```

**不变**:`swap` / `by_ingredients` 仍 402 拦(它们是「生成新内容」;查看已有走 today 页)。`cached` 判定只看「plan 行存在」(不限 `llm_explanation` 是否为 None —— LLM 降级(rule 兜底)产出的 plan 也算已有内容,应可查看;全空 plan(如 <6 月)也照常返回,前端诚实空态承接)。

**为什么不再有竞态**:view-only 路径是纯读(无 LLM、无 ledger 写),`acquire_quota_lock` 仍保留(事务内自动释放,无害)但不参与扣费原子性 —— 扣费竞态仍在「生成」路径上由 advisory lock 保护。

**测试**(`tests/routers/test_recommend_routes.py`):
- 额度耗尽(count=3)+ 今日已有 plan → `GET /today` 返回 **200 + 缓存的 meals + remaining=0**,不调 LLM(ScriptedLLM.calls 空),不新增 ledger 行。
- 额度耗尽 + 今日**无** plan → 仍 402。
- 额度未耗尽 + 无缓存 → 正常生成(200,扣 1 次)。

---

## 4. 契约变更

| 端点 | 变更 |
|---|---|
| `GET /api/credits/remaining`(新) | `{remaining_free_calls:int, daily_free_calls:int}` |
| `seed/data/recipes.json` | +5 食谱(幂等 upsert) |

前端 `lib/types.ts` 无需改(remaining 字段已存在);新增 `lib/quota-context.tsx`。

---

## 5. 测试 + DoD

**后端**:
- 食谱覆盖测试(6–24 每月龄×每餐次 ≥1 候选);seed_validate 全过;`pytest` 绿(现有 222 + 新增)。
- `/api/credits/remaining` 路由测试(0/N/跨日)。
- 重新 seed 后,2 月龄宝宝 `/today` 仍全空(LLM 解释保留);**8 月** / **12 月** / **20 月**宝宝 `/today` 4 餐全有(覆盖修复验证)。

**前端**:`npm test` + `npm run build` 绿。
- QuotaProvider:挂载 fetch / setRemaining 同步 / token 变化重取。
- today:全空态渲染 NoMealsToday(含 explanation)+ 常驻额度仍可见;单空位诚实文案。
- top-header / bottom-nav:额度 chip 渲染 + N=0 琥珀态。

**Live E2E**(双断点):
- 新建 2 月龄宝宝 → 今日页:诚实「宝宝还小」+ LLM 解释 + 额度可见。
- 新建 8 月 / 14 月 / 20 月宝宝 → 今日 4 餐齐全(覆盖修复)。
- 配额耗尽(连调 3 次)→ 第 4 次 402 → 各态文案 + 额度 0;额度在 profile/by-ingredients 页也可见。
- 换一个 / 反馈 / 按食材找 正常,额度随之同步。

**DoD**:月龄内 4 餐无空缺;<6/>24 月诚实文案 + 不丢解释;额度全页面/全态可见;**额度耗尽后仍可查看今日已生成方案**(view-only);换一个/按食材找 耗尽时仍 402;3 端点行为不变;`pytest`+`npm test`+`build` 绿;DeepSeek key 不入库;commits 本地未 push。

---

## 6. 任务拆分(SDD,全 opus)

1. **后端 - 补食谱目录**(5 食谱 + 覆盖测试 + 重新 seed + seed_validate 过)。
2. **后端 - 额度层**:`get_today` view-only 修复(缓存优先于 402)+ 新 `GET /api/credits/remaining` 端点 + 测试。
3. **前端 - 全局额度**(QuotaProvider + top-header/bottom-nav 常驻指示器 + 移除 today hero chip + 响应同步)。
4. **前端 - 诚实空态**(今日页 NoMealsToday + 单空位文案 + 建档 <6 月提示)。
5. **final review + 旅程 E2E(2/8/14/20 月、配额耗尽→仍可查看、换一个/反馈/按食材)+ finish**。
