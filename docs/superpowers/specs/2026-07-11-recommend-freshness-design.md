# 推荐随档案保持新鲜 + 用户掌控 设计文档

> **状态**:根因已确认(API 复现),设计待评审
> **日期**:2026-07-11
> **触发**:用户旅程 —— >24 月宝宝无推荐;改档案出生日期到月龄内后**仍无推荐**;想要一个「给我推荐」的按钮 + 重新识别月龄,或更合理的设计;并把类似旅程问题想清楚。
> **关系**:journey-ux(已合并 `6ac2540`)的延续。不阻塞 P6。

---

## 1. 目标与范围

让今日推荐**始终反映当前档案**,并给用户**掌控感**与**诚实的出路**。

### 1.1 交付(A+B+C+D,全案)

**A. 后端 - 档案变更即失效今日缓存(核心)**:`PUT /api/baby`(仅当 `birth_date` 实变)、`PUT /api/allergens`、`PUT /api/preferences` 成功后,删除该宝宝今日的 `DailyPlan` → 下次进今日自动按新档案重新生成。**「改档案 → 推荐刷新」无需按钮。** name/gender 编辑、feedback 不触发(无影响 / 不打扰当日方案)。

**B. 后端 - 越界宝宝跳过 LLM(不扣额度)**:`recommend_today_ai` 在月龄 `<6` 或 `>24` 时,不调 LLM,直接返回罐头诚实文案 + 全空餐的 `DailyPlan`(仍缓存以便 reload 免费看),**不计额度**(不写 ledger)。瞬时响应。

**C. 后端 + 前端 - 「重新搭配今日」按钮**:新 `POST /api/recommend/today/regenerate`(额度门控:耗尽 402)→ 删今日缓存 + 重新生成 + 返回(同 GET 形状,扣 1 次)。前端今日页二级按钮;耗尽 → toast「今日额度已用完」;越界宝宝隐藏(重搭无意义)。

**D. 前端 - 越界文案出路 + 档案保存 toast**:`NoMealsToday` 的 `>24` 月分支追加「若月龄填写有误,可在档案中修改出生日期」;`<6` 月文案保留。档案三段(基础/过敏/偏好)保存成功 toast 改为「已保存,推荐将按新档案更新」(设预期)。

### 1.2 不做(YAGNI)
- 不扩目录到 >24 月(产品定位 6–24 月;>24 月靠诚实文案 + 改出生日期出路)。
- 不改 LLM 提示词 / 计费模型(3 次/天、402、advisory lock、view-only 不变)。
- feedback 不失效缓存(换一个/重搭已即时读新观察状态)。
- 不做 pull-to-refresh(用显式按钮替代,语义更清)。

---

## 2. 根因(已确认)

`app/recommend/ai_pipeline.py:recommend_today_ai` 命中即短路:`if existing is not None and existing.llm_explanation is not None: return existing`(缓存键 `(baby_id, date)`,**对档案变化无感知**)。叠加 journey-ux 加的 view-only 路径(`get_today` 缓存优先于 402),一旦今日生成过 plan(含越界全空 plan),后续 reload 永远返回旧 plan。

**复现(API,2026-07-11)**:
1. 建宝宝 birth `2024-01-01`(30 月)→ `GET /today` = 4 餐全空 + 「候选食谱池为空…」(plan 缓存,扣 1 次额度)。
2. `PUT /api/baby {birth_date:"2025-11-01"}` → age_months=8(月龄内)。
3. `GET /today` → **仍 4 餐全空 + 同一条 stale 解释**(缓存命中,未按 8 月重新生成)。

**附带问题**:越界(<6 / >24)宝宝当前会**白白扣 1 次额度**,只为拿到一条「候选池为空」的空结果。

---

## 3. 设计

### 3.1 后端 A - 档案变更失效缓存

新增 helper(放 `app/recommend/pipeline.py` 或新 `app/recommend/cache.py`):
```python
def invalidate_today_plan(session: Session, baby_id: int, today: date) -> None:
    """删除该宝宝今日的 DailyPlan,使下次 GET /today 按当前档案重新生成。"""
    session.execute(delete(DailyPlan).where(DailyPlan.baby_id == baby_id, DailyPlan.date == today))
```
挂载点:
- `PUT /api/baby`(`app/routers/baby.py` 或对应 router):取旧 `baby.birth_date`;update 后,若 `req.birth_date` 与旧值不同(实变)→ `invalidate_today_plan(session, baby.id, date.today())`。name/gender 变更不触发。
- `PUT /api/allergens`:成功后 → 失效(安全:重新过滤忌口)。
- `PUT /api/preferences`:成功后 → 失效(liked/disliked 影响 sort)。
均与各自 update 同事务(delete + commit 一起)。

### 3.2 后端 B - 越界跳过 LLM

`recommend_today_ai` 开头,在 build candidates 之前:
```python
profile = build_profile(session, baby_id, today)
if profile.age_months < 6 or profile.age_months > 24:
    canned = (_UNDER_6_MSG if profile.age_months < 6 else _OVER_24_MSG)
    plan = DailyPlan(baby_id=baby_id, date=today, meals={m: None for m in _EMPTY_MEALS},
                     llm_explanation=canned)
    upsert(plan)  # 缓存,但本次函数内未触碰 llm/MeteredLLM → endpoint 的 _record_usage 见 usage=None → 不扣费
    return plan
```
- `_UNDER_6_MSG` = 「宝宝月龄较小,一般满 6 个月开始添加辅食,目前以奶类(母乳/配方奶)为主。」
- `_OVER_24_MSG` = 「宝宝已超过 6-24 月的辅食推荐月龄,本应用暂不覆盖更大月龄的食谱。」
- 关键:本函数不调 `llm.call`,所以 `metered.total_usage()` 为 None → `_record_usage` 不写 ledger → **不扣额度**。
- 仍缓存(reload 走 view-only,免费)。
- swap / by-ingredients 调 `recommend_today_ai` 作兜底 → 越界宝宝同样拿到罐头 plan,随后各自「无候选」分支自然处理(swap 返回 plan 不变;by-ingredients 返回 (plan, []) no-match)。

### 3.3 后端 C - 重新搭配端点

`app/routers/recommend.py`:
```python
@router.post("/today/regenerate")
def regenerate_today(...同 get_today 的依赖...):
    baby = _get_baby_or_404(session, user_id)
    acquire_quota_lock(session, user_id)
    if today_call_count(session, user_id) >= settings.daily_free_calls:
        raise HTTPException(402, f"今日 {settings.daily_free_calls} 次免费推荐已用完,明日 0:00 重置")
    # 强制重新生成:先删今日缓存(否则 recommend_today_ai 会短路返回旧 plan)
    invalidate_today_plan(session, baby.id, date.today())
    metered = MeteredLLM(llm)
    plan = recommend_today_ai(session, baby.id, date.today(), metered)
    _record_usage(metered, user_id=user_id, baby_id=baby.id, scenario="today")
    return {"meals": _meals_with_summary(session, plan), "llm_explanation": plan.llm_explanation,
            "remaining_free_calls": max(0, settings.daily_free_calls - today_call_count(session, user_id))}
```
- 与 GET 的区别:无 view-only(强制生成);**先 invalidate** 再生成(否则缓存短路)。
- 越界宝宝也会走这里,但 B 让它不调 LLM/不扣费(返回罐头)。所以 regenerate 对越界 = no-op(同罐头结果,免费)。前端据此隐藏按钮。

### 3.4 前端 C+D

- `lib/api.ts`:`regenerateToday()` → `POST /api/recommend/today/regenerate`(返回同 `RecommendResponse`)。
- 今日页 `TodayContent`:在「今日餐次」标题行右侧加二级按钮「重新搭配」(RefreshCw 图标)。点击 → `api.regenerateToday()` → `setMeals/setExplanation/quota.setRemaining`;402 → toast「今日额度已用完,明日再试」;loading 态。**隐藏条件**:`allMealsNull && (ageMonths<6 || ageMonths>24)`(越界重搭无意义)。
- `NoMealsToday`:`>24` 月分支,正文 explanation 之外追加提示行「若月龄填写有误,可在档案中修改出生日期」(可点 → 跳 `/profile`)。
- `profile-edit.tsx`:三段保存成功 toast 由「已保存」→「已保存,推荐将按新档案更新」。

---

## 4. 契约变更

| 端点 | 变更 |
|---|---|
| `PUT /api/baby` | birth_date 实变 → 副作用:删今日 plan(无响应变化) |
| `PUT /api/allergens` / `PUT /api/preferences` | 成功 → 副作用:删今日 plan |
| `GET /api/recommend/today` | 越界(<6/>24)→ 罐头文案 + 不扣额度(行为优化,响应形状不变) |
| `POST /api/recommend/today/regenerate`(新) | 强制重新生成;402 耗尽;返回同 GET |

前端 `lib/types.ts` 无需改;`lib/api.ts` 加 `regenerateToday`。

---

## 5. 类似旅程问题(已考虑)

- **过敏安全**:档案新增过敏源后,今日已推荐菜可能含该过敏源 → A 的失效+下次进今日重新过滤解决(与既有 allergen 硬过滤安全一脉相承)。
- **额度耗尽 + 改档案**:失效后无缓存 → 下次进今日 402(极端;旧 plan 本就 profile-stale)。文案已说明「明日重置」,可接受。
- **反馈(已尝试)**:不失效当日 plan(不打扰);后续 换一个/重搭 已即时读新观察状态(`build_profile` 每次新鲜)。
- **越界扣费**:B 解决(不再为空结果烧额度)。
- **多次改档案**:每次失效 → 下次进今日至多重新生成一次(首访重新生成并回缓存;后续 reload 命中)。

---

## 6. 测试 + DoD

**后端**:
- 失效:① PUT baby 改 birth_date → 今日 plan 删除(下次 GET 重新生成,年龄段变);② PUT baby 改 name/gender → plan **不**删;③ PUT allergens/preferences → plan 删。
- 越界:<6 与 >24 宝宝 GET /today → 全空 + 罐头文案 + remaining 不变(3)+ LLM 未调 + 无 ledger 行。
- regenerate:200 + 新 plan + remaining-1;耗尽 → 402;越界 → 罐头(不扣费)。
- `pytest` 绿(229 基线 + 新增)。

**前端**:`npm test` + `build` 绿。
- 今日页:重新搭配按钮 in-range 显示 / 越界隐藏;点击调 regenerate + 刷新;402 toast。
- NoMealsToday >24 提示行;profile 保存 toast 文案。

**Live E2E**(双断点):>24 月宝宝改出生日期到月龄内 → 今日出现 4 餐(A);<6 月宝宝今日不扣额度、瞬时罐头(B);in-range 宝宝点「重新搭配」换一批 + 额度-1(C);越界宝宝无按钮、文案有出路(D)。

**DoD**:档案变更(birth_date/过敏/偏好)→ 今日按新档案刷新;越界不扣额度 + 罐头诚实;重新搭配按钮可用 + 耗尽 402 + 越界隐藏;>24 文案出路;3 端点行为(view-only/计费)不回归;`pytest`+`npm test`+`build` 绿;key 不入库;commits 本地未 push。

---

## 7. 任务拆分(SDD,全 opus)

1. **后端 - 档案变更失效今日缓存**(helper + baby/allergens/preferences router 挂钩 + 测试)。
2. **后端 - 越界跳过 LLM + 重新搭配端点**(`recommend_today_ai` 越界短路 + `POST /today/regenerate` + 测试)。
3. **前端 - 重新搭配按钮 + 越界文案出路 + 档案保存 toast**(api.regenerateToday + 今日页按钮 + NoMealsToday >24 提示 + profile toast + 测试)。
4. **final review + 旅程 E2E + finish**。
