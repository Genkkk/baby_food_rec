# 计费 v1:每日免费配额 + 402 硬限制 设计文档

> **状态**:设计已确认,待写实现计划
> **日期**:2026-07-09
> **依赖**:P5b 的 `credit_ledger` + `MeteredLLM` 扣费(已合并 main);P5c 前端。
> **关系**:独立小特性(fast-follow #2)。不阻塞 P6。

---

## 1. 目标与范围

**目标**:给每个用户每天 **3 次免费 LLM 调用**额度;超出 → 推荐端点返回 **402**,前端显示「今日免费额度已用完,明日重置」;today 页显示「今日剩余 N 次」。为以后按调用/按 token 计费留好接口。

### 1.1 交付
1. **后端 - 配额检查**:每日 3 次免费调用(config);3 个推荐端点(today/swap/by-ingredients)调 LLM **前**检查当日已用次数;≥3 → `402`(不调 LLM、不写 ledger)。
2. **后端 - 响应带剩余**:推荐响应增加 `remaining_free_calls: int`(本次调用后剩余)。
3. **前端 - 剩余指示器**:today 页 header 显示「今日剩余 N 次」。
4. **前端 - 402 态**:today/swap/by-ingredients 收到 402 → 专门的「额度已用完,明日 0:00 重置」态(替代通用错误)。

### 1.2 不做(YAGNI)
- 支付集成、充值、套餐、per-user 差异配额 → 真计费阶段。
- 按调用估算成本的预检查(当前是"已用次数 < 配额"即放行,允许本次略超;更严的估算留 fast-follow)。
- credits(token 数据)继续记录但**不用于配额**(配额按调用次数);credits 留作未来按 token/模型计费的数据底座。
- 配额管理后台、配额变更审计 → 不做。

---

## 2. 关键设计决策

| 决策点 | 结论 | 理由 |
|---|---|---|
| **配额单位** | **调用次数**(3 次/天),非 credits | 用户明确"每天免费三次";次数比 token 直观 |
| **发放模型** | 每日免费配额(本地 0 点重置) | MVP 无支付;每日重置最容错、天然限成本;无需 grants/balance 表 |
| **当日用量** | `count(credit_ledger rows where user_id=? and date(created_at)=today)` | ledger 每次成功 LLM 调用一行;计行数即计调用;缓存命中不算(无 ledger 行) |
| **enforcement** | **402 硬拒绝**(超额不调 LLM、不扣费) | 用户选;明确、可预测 |
| **credits 列** | 保留(记录 token 数据),**不参与配额** | 已建好,未来按 token/模型计费的底座;YAGNI 不删 |
| **剩余展示** | 推荐响应带 `remaining_free_calls`;today 页显示 | 用户要"剩余几次";响应里带最简(无需新端点) |

---

## 3. 后端改动

### 3.1 配置(`app/config.py`)
```python
    # 每日免费 LLM 调用次数(3 个推荐端点共享;本地 0 点重置)
    daily_free_calls: int = 3
```

### 3.2 配额检查 helper(`app/credits.py`)
```python
from datetime import date
from sqlalchemy import func, select

def today_call_count(session: Session, user_id: int, today: date) -> int:
    """该用户当日已成功的 LLM 调用数(= credit_ledger 当日行数)。"""
    return session.execute(
        select(func.count()).select_from(CreditLedger).where(
            CreditLedger.user_id == user_id,
            func.date(CreditLedger.created_at) == today,
        )
    ).scalar_one()
```
- 配额判断:`today_call_count(...) >= settings.daily_free_calls` → 超额。
- 剩余:`max(0, daily_free_calls - today_call_count_after_this_call)`。

### 3.3 推荐端点预检查(`app/routers/recommend.py`)
3 个端点(today/swap/by-ingredients)在调 pipeline **前**:
```python
if today_call_count(session, user_id, date.today()) >= settings.daily_free_calls:
    raise HTTPException(
        status_code=402,
        detail=f"今日 {settings.daily_free_calls} 次免费推荐已用完,明日 0:00 重置",
    )
plan = recommend_xxx_ai(...)            # 调 LLM(可能成功/降级)
_record_usage(metered, ...)             # 成功才写 ledger
used_after = today_call_count(session, user_id, date.today())
return {
    "meals": _meals_with_summary(...),
    "llm_explanation": ...,
    "remaining_free_calls": max(0, settings.daily_free_calls - used_after),
}
```
- **超额时不调 LLM、不写 ledger**(成本为 0)。
- `remaining_free_calls` = 本次后剩余(基于本次写入后的 ledger 行数;若本次降级未写 ledger,则不变)。
- by-ingredients 同样返回 `remaining_free_calls`(+ `missing`)。

### 3.4 测试
- `today_call_count`:当日 0 行→0;N 行→N(跨日不计)。
- 路由:配额内 → 200 + `remaining_free_calls` 正确 + ledger 写一行;第 4 次(已 3 行)→ **402 + 不调 LLM + ledger 无新行**;改日期(monkeypatch/freeze)→ 重置可用。
- 降级路径(LLM 失败→规则)不写 ledger → 不消耗次数。
- 现有 217 不破坏(响应加字段兼容)。

---

## 4. 前端改动

### 4.1 类型(`frontend/lib/types.ts`)
`RecommendResponse` + `ByIngredientsResponse` 加 `remaining_free_calls: number`。

### 4.2 today 页剩余指示器(`frontend/app/(app)/page.tsx`)
header 显示「今日剩余 **N** 次」(N = `response.remaining_free_calls`)。N=0 时暖色提示(下个操作会 402)。frontend-design:小、不抢眼、与 header 一致。

### 4.3 402 态(today/swap/by-ingredients)
- `apiFetch` 已解析 FastAPI `{"detail":...}` → `ApiError(402, "今日 3 次免费推荐已用完,明日 0:00 重置")`。
- today 页:收到 402 → 显示专门「**今日免费额度已用完**」态(替代通用加载失败),文案 = `error.message`,无"重试"(重试也无用)。
- swap:402 → toast「今日额度已用完,卡片不变」。
- by-ingredients:402 → 结果区「今日额度已用完,明日再试」。

### 4.4 测试(Vitest+RTL)
- today 渲染剩余指示器(mock response.remaining_free_calls)。
- today 收到 402 → 显示「额度已用完」态。
- swap 402 → toast + 卡片不变;by-ingredients 402 → 提示。

---

## 5. 响应契约变更

| 端点 | 变更 |
|---|---|
| `GET /api/recommend/today` | 加 `remaining_free_calls: int`;超额 → 402 |
| `POST /api/recommend/swap` | 同上 |
| `POST /api/recommend/by-ingredients` | 同上(+ `missing` 不变) |

前端 `types.ts` + `api.ts` 同步。

---

## 6. 测试策略 + DoD

**后端**:`today_call_count` + 路由(配额内/402/重置/降级不消耗);217→219+ 不破坏。
**前端**:剩余指示器 + 三处 402 态;`npm run build` clean。
**Live E2E**:连调 3 次 LLM → 第 4 次 402 → today 显示「已用完」+ 指示器 0;次日重置(改日期验证)。
**DoD**:3 端点预检查 + 402 + `remaining_free_calls`;today 指示器;三处 402 态;配额=3(config 可调);测试全绿;key 不入库。

---

## 7. 任务拆分(SDD,全 opus)

1. **后端**:`daily_free_calls` config + `today_call_count` + 3 端点预检查 + 402 + `remaining_free_calls` + 测试。
2. **前端**:类型 + today 剩余指示器 + 三处 402 态 + 测试。
3. **final review + live E2E(用到超额→402)+ finish**。
