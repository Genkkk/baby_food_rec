# 会员订阅与付费(模拟支付) 设计文档

> **状态**:设计已确认,待写实现计划
> **日期**:2026-07-18
> **依赖**:`credit_ledger` + 计费 v1 每日 3 次免费配额 + 402(已合并 main);P5 前端。
> **关系**:**计费 v2**。计费 v1(`2026-07-09-billing-quota-design.md`)明确把"支付/套餐/per-user 差异配额"推迟到"真计费阶段";本文档即该阶段的第一步——**搭好会员+订单+支付网关的完整骨架,支付环节用 mock 即时开通**,真实微信支付/支付宝到位后只需新增一个网关实现。

---

## 1. 目标与范围

**目标**:让用户有自助入口完成**付费开通会员**(月卡 ¥18 / 年卡 ¥128),开通后获得**更高的每日推荐额度**(免费 3 次/天 → VIP 50 次/天)并**解锁「按食材搭配」**生成;同时把现有额度计费从"读 ledger COUNT"升级为**可支撑高并发的计数表**,并消除"LLM 调用期间持有 DB 连接"的吞吐瓶颈。

### 1.1 交付
1. **后端 - 数据模型**:会员字段上 `users` 行;新增 `orders`、`daily_quota_usage` 两表;新增 `MembershipTier` / `OrderStatus` 枚举。
2. **后端 - 会员生命周期**:`effective_tier(user)` 读时计算(到期自动降级,无后台 job);按 tier 取每日上限。
3. **后端 - 额度计数重写**:专用计数表 + 原子 UPSERT 预留,取代 `COUNT(credit_ledger)`;**不再需要 advisory lock**;`degrade` 时减回以保留"不成功不扣"。
4. **后端 - 连接释放重构**:4 个推荐端点改为分阶段会话(读→关→LLM→写),LLM 期间不持连接。
5. **后端 - 支付网关抽象**:`PaymentGateway` 接口 + `MockPaymentGateway` 实现;mock「支付」与真实 webhook 走**同一条幂等激活路径**。
6. **后端 - API**:`/api/membership/{status,orders,pay,callback}`;4 个推荐端点切 `get_current_user` + per-tier 上限 + by-ingredients 免费用户 403。
7. **前端**:MembershipContext(由 QuotaContext 演进)、会员页 `/membership`、第 4 个导航 tab、桌面「升级」按钮、各 402/403 触点的升级 CTA、mock 支付弹层。
8. **基础限流**:SMS 发送 + 推荐端点按 phone/IP/user 限频(进程内 token bucket)。

### 1.2 不做(YAGNI)
- **真实支付通道**(微信支付/支付宝商户号对接)→ 商户号到位后的 fast-follow(仅需新增 `WechatPayGateway`/`AlipayGateway` 实现 + 挂验签)。
- **自动续费**:本期为"一次性周期购买"(到期手动续费);auto-renew 留给真实支付阶段。
- **预付费余额/充值**(`balance`/`grants` 表)→ 不做;会员是周期制,非余额制。
- **会员管理后台 / 订单退款流程 UI** → 不做(mock 不退款;真实支付再加)。
- **async 全栈迁移 / Redis / PgBouncer / 读副本** → 文档化为长远 scale 路径(§8),本期不做。
- `credit_ledger` **不动**(继续记录所有调用的 token 审计,作未来按 token 计费底座)。

---

## 2. 关键设计决策

| 决策点 | 结论 | 理由 |
|---|---|---|
| **架构** | **A:Provider-ready 订单+网关** | 订单/会员表真实支付也要用;网关接口让换通道零改路由/UI。最贴合"搭架子"意图 |
| **会员态存放** | 字段直接上 `users` 行(`tier` + `membership_expires_at`) | 每次计量请求都要查;随 `get_current_user` 一次 PK 查询拿到,省 join;`orders` 表留购买历史 |
| **JWT 放 tier?** | **不放** | token 7 天有效,刚付费若 token 陈旧会仍显免费态;每次查库更可靠,PK 查询廉价 |
| **到期降级** | `effective_tier` **读时计算**,不写库、无 job | 到期即自动回 free;无后台依赖 |
| **续费** | 在当前 `expires_at` 上**叠加** `period_days` | 未到期续费不损失天数 |
| **金额** | 以**分**存 `BigInteger`(`amount_fen`),下单时从服务端 plan 配置**快照** | 绝不浮点、绝不信客户端传价;历史订单不受调价影响 |
| **每日额度** | 免费 3/天 → VIP 50/天(config) | VIP 提额保留成本天花板,防 LLM 费用失控 |
| **按食材** | **生成**为 VIP 专属(免费可预览/选材,生成 403) | 高价值功能做 freemium 钩子;预览不跑 LLM(不花 token) |
| **额度计数** | **专用 `daily_quota_usage` 计数表** + 原子 UPSERT | O(1)、不扫历史、行锁天然串行同用户并发、去 advisory lock、吞吐天花板提高 |
| **连接释放** | 推荐端点分阶段会话,LLM 期间不持连接 | 吞吐从 ~3.75 → ~10 次/秒(线程池上限) |
| **支付幂等** | `_handle_paid_callback` 首行 `if status==paid: return` | 防重复 webhook / 重复 pay |
| **同日跨 tier** | 计数与 tier 无关,升级当天已用次数计入新上限 | 计数是"今日总调用",cap 按当前 tier 取;简单可辩护 |

---

## 3. 数据模型

### 3.1 新增枚举(`app/models/enums.py`,字符串枚举)
- `MembershipTier`:`free` | `vip`
- `OrderStatus`:`pending` | `paid` | `cancelled` | `refunded`

### 3.2 `users` 加列
| 列 | 类型 | 约束 |
|---|---|---|
| `tier` | `MembershipTier` | 默认 `free`,NOT NULL |
| `membership_expires_at` | `DateTime(timezone=True)` | nullable(null = 无到期;免费态) |

### 3.3 新表 `orders`
| 列 | 类型 | 说明 |
|---|---|---|
| `id` | int PK | |
| `order_no` | `String(32)` | unique, indexed;业务单号 `BFR<ts><rand>` |
| `user_id` | FK `users` | ON DELETE CASCADE, indexed |
| `plan_id` | `String(16)` | `monthly` / `yearly` |
| `amount_fen` | `BigInteger` | 下单时从 plan 快照(1800 / 12800) |
| `period_days` | `Integer` | 下单时快照(30 / 365) |
| `status` | `OrderStatus` | 默认 `pending` |
| `provider` | `String(16)` | `mock` / 未来 `wechat`/`alipay` |
| `provider_order_id` | `String` nullable | 支付方交易号 |
| `paid_at` | `DateTime(tz)` nullable | |
| `created_at` / `updated_at` | `DateTime(tz)` | |

索引:`orders.order_no` unique、`orders.user_id`、`orders(user_id, created_at)`。

### 3.4 新表 `daily_quota_usage`(额度计数,取代 COUNT)
| 列 | 类型 |
|---|---|
| `user_id` | FK `users` ON DELETE CASCADE |
| `usage_date` | `Date` |
| `call_count` | `Integer` NOT NULL DEFAULT 0 |

主键 `(user_id, usage_date)`。每用户每天一行。**取代** `today_call_count` 的 `COUNT(*) FROM credit_ledger`。

### 3.5 Plans 配置化(`app/billing/plans.py`,**非 DB 表**)
```python
PLANS = {
    "monthly": {"label": "月卡", "price_fen": 1800,  "period_days": 30,  "tier": "vip"},
    "yearly":  {"label": "年卡", "price_fen": 12800, "period_days": 365, "tier": "vip"},
}
```
YAGNI:仅 2 个套餐、无需后台编辑。下单时 `price_fen`/`period_days` 快照到 `orders`;日后要后台可编辑再迁移为表。

### 3.6 `credit_ledger`
**不动**。继续记录所有调用(free+VIP)的 token 审计。配额改由计数表判定,ledger 仅留作未来按 token/模型计费的底座。

---

## 4. 会员生命周期与额度(`app/billing/membership.py`)

```python
def effective_tier(user: User) -> MembershipTier:
    """读时计算:VIP 且未到期 → vip,否则 free。不写库。"""
    if user.tier == MembershipTier.vip and (
        user.membership_expires_at is None
        or user.membership_expires_at > now()
    ):
        return MembershipTier.vip
    return MembershipTier.free

def daily_quota_for_tier(tier: MembershipTier) -> int:
    return settings.vip_daily_calls if tier == MembershipTier.vip else settings.daily_free_calls
```
- 配置(`app/config.py`):`daily_free_calls: int = 3`、`vip_daily_calls: int = 50`、`payment_provider: str = "mock"`。
- **续费叠加**:`activate_or_extend(user, period_days)` →
  - 当前 VIP 且未到期:`expires_at += period_days`
  - 否则:`tier = vip; expires_at = now() + period_days`

---

## 5. 额度拦截重构

### 5.1 计数表原子预留(`app/billing/quota.py`)
```python
def reserve_quota_slot(session, user_id, cap) -> bool:
    """原子地预留一次额度。成功(放行)→ True;已到顶 → False。
    单行 UPSERT,同用户并发在该行上自然串行(行锁),无需 advisory lock。"""
    today = func.current_date()
    result = session.execute(
        text("""
            INSERT INTO daily_quota_usage (user_id, usage_date, call_count)
            VALUES (:uid, CURRENT_DATE, 1)
            ON CONFLICT (user_id, usage_date) DO UPDATE
              SET call_count = daily_quota_usage.call_count + 1
            WHERE daily_quota_usage.call_count < :cap
            RETURNING call_count
        """),
        {"uid": user_id, "cap": cap},
    )
    return result.first() is not None   # WHERE 不成立 → 无 RETURNING 行 → 到顶

def refund_quota_slot(session, user_id) -> None:
    """degrade(LLM 未真正调用)时 best-effort 减回,保留'不成功不扣'语义。"""
    session.execute(text("""
        UPDATE daily_quota_usage SET call_count = call_count - 1
        WHERE user_id = :uid AND usage_date = CURRENT_DATE AND call_count > 0
    """), {"uid": user_id})
```
- `now()`/`CURRENT_DATE` 由会话时区钉为 `Asia/Shanghai`(`db/session.py` 既有 listener)→ 「0:00 重置」= 中国 0:00 不变。
- SQLite 测试同样支持 `ON CONFLICT`,并发竞态测试不依赖真 PG。

### 5.2 推荐端点分阶段会话(连接释放)
4 个端点不再用贯穿全请求的单一 `get_session`,改为显式分阶段:
```python
# 阶段 1:读取(宝宝 / 缓存计划)+ 预留额度,提交并关闭会话
with session_factory() as s:
    baby = _get_baby_or_404(s, user_id)
    cached = _read_cached_plan(s, baby, today)   # 仅 GET /today
    if cached is not None:
        s.commit()
        return _as_viewonly(cached)   # 命中缓存:不计额、不调 LLM(view-only 读)
    tier = effective_tier(user)
    if endpoint == "by_ingredients" and tier == MembershipTier.free:
        raise HTTPException(403, "按食材搭配为会员专享功能")
    if not reserve_quota_slot(s, user_id, daily_quota_for_tier(tier)):
        msg = ("今日 VIP 额度已用完,明日 0:00 重置" if tier == MembershipTier.vip
               else f"今日 {settings.daily_free_calls} 次免费推荐已用完,明日 0:00 重置")
        raise HTTPException(402, msg)
    s.commit()                        # 预留落库后释放连接

# 阶段 2:LLM 调用 —— 不持任何 DB 连接
metered = MeteredLLM(llm)
plan = recommend_today_ai(...)   # 可能 degrade

# 阶段 3:写 ledger(独立短会话);degrade 则减回计数
_record_usage(metered, user_id=..., baby_id=..., scenario=...,
              refund_on_degrade=True)
```
- **会话工厂可注入**:用 `Depends(get_session_factory)` 注入 `sessionmaker`,测试可 override(保持现有 sqlite 测试可跑)。
- 缓存命中(GEt /today 命中 `DailyPlan`):**不预留、不写 ledger、不计 quota**(与现状一致,view-only 读不计费)。
- `degrade`(LLM 失败/无 key):`refund_on_degrade=True` → 减回预留,保留计费 v1 的"不成功不扣"。

### 5.3 by-ingredients 门禁
- 免费用户:可打开页面、浏览/选材(前端不调 API);点「生成方案」前端拦下弹升级引导;绕过前端直调 → 后端 **403** 兜底。
- VIP 用户:正常生成,**消耗** VIP 当日额度(与 today/swap 共享计数表)。

---

## 6. 支付网关抽象(`app/billing/gateway.py`)

```python
class PaymentGateway(Protocol):
    name: str
    def create_payment(self, order: Order) -> PaymentIntent: ...
    def parse_callback(self, payload: dict, headers: dict) -> CallbackResult: ...

class MockPaymentGateway:
    name = "mock"
    def create_payment(self, order) -> PaymentIntent:
        return PaymentIntent(provider_order_id=f"MOCK{order.order_no}", pay_url=None)
    def parse_callback(self, payload, headers) -> CallbackResult:
        return CallbackResult(order_no=payload["order_no"], success=True,
                              provider_order_id=payload.get("provider_order_id"))
```
- `get_payment_gateway()` 依赖:按 `settings.payment_provider`(默认 `mock`)返回实例。
- **同一条激活路径**:`_handle_paid_callback(session, order_no)`:
  1. 幂等:`order = ...; if order.status == OrderStatus.paid: return`(防重复回调)
  2. 标记 `order.status = paid`、写 `paid_at` / `provider_order_id`
  3. `activate_or_extend(user, order.period_days)`(叠加续费)
- mock 的 `POST /orders/{order_no}/pay` 直接调 `_handle_paid_callback`(不经 HTTP);真实 provider 来了挂 `POST /callback` 走 `parse_callback` 验签 → 同一个 `_handle_paid_callback`。**路由/UI 零改**。

---

## 7. 鉴权依赖重构

- 新增 `get_current_user(credentials, session) -> User`:解码 JWT → `session.get(User, user_id)` → 401 on 失败。返回完整 `User` 行(含 `tier`/`membership_expires_at`)。
- 4 个推荐端点 + `/api/membership/*` + `/api/credits/remaining` 切到 `get_current_user`(从 `get_current_user_id` 升级)。
- **JWT 不放 tier**(见 §2)。

---

## 8. 并发与可扩展性

### 8.1 当前瓶颈(诚实评估)
| 瓶颈 | 现状 | 影响 |
|---|---|---|
| LLM 期间持有 DB 连接 | advisory lock 持有到请求结束 | 吞吐被连接数卡 |
| 连接池默认 15 | `pool_size=5 + max_overflow=10` | 稳态推荐 ≈ **3.75 次/秒** |
| 线程池默认 40 | 同步端点跑 anyio 线程池 | 即便放开连接也卡 ~10 次/秒 |
| `COUNT(*)` 扫历史 | `date(created_at)=today` 使索引失效 | O(历史)/每次计量调用 |
| 零限流 | SMS / 推荐端点可被脚本刷 | 烧 LLM/SMS 预算 |

换算:1k DAU × 3 ≈ 3k 次/天,峰值 ~0.3 次/秒 → 调池子即够;100k DAU × 3 ≈ 30 万次/天,峰值 ~15–20 次/秒 → 现状必破。

### 8.2 本次就做(便宜、高杠杆)
1. **计数表**(§5.1):O(1)、去 advisory lock、闭合 TOCTOU。
2. **连接释放重构**(§5.2):LLM 期间不持连接 → 吞吐 ~3.75 → ~10 次/秒。
3. **连接池调大**:`create_engine(..., pool_size=20, max_overflow=20)`(40 连接);部署文档注明 PG `max_connections` ≥ 实例数 × 40 + 余量。
4. **基础限流**(进程内 token bucket,够用到几 k DAU):SMS 按 phone+IP(60s/次、10 次/天);推荐端点按 user 限频。
5. **会员读廉价**:`effective_tier` 随 `get_current_user` 一次 PK 查询;订单/支付非热点(购买低频)。

### 8.3 长远 10 万级(文档化,带触发条件,本期不建)
| 杠杆 | 何时拉 | 做什么 |
|---|---|---|
| **async 迁移** | DAU 趋近 2–3 万 或 峰值 rec/s > ~5 | 全栈 async(SQLAlchemy + httpx + 路由 + LLM adapter)。**100k 的根本解** |
| **PgBouncer** | app 实例 >1 或连接吃紧 | transaction-mode,N×40 复用到少量 PG 连接 |
| **Redis** | 同上 | 会员态缓存(TTL 60s,购买回调失效)+ 限流后端 |
| **读副本** | 读压大 | catalog / 今日计划读走只读副本 |
| **横向扩** | 任何时候 | 无状态 app × N + LB(当前已无状态) |

> **本次设计不阻碍 async 迁移**:计数表、短事务预留、`get_current_user`、网关抽象均 async-friendly。

---

## 9. API 面(`/api/membership/*`,除 callback 均 `get_current_user` 鉴权)

| 端点 | 作用 | 返回 |
|---|---|---|
| `GET /api/membership/status` | 当前会员态 + 额度 + 套餐 | `{tier, is_vip, expires_at, daily_quota, remaining_today, plans:[{plan_id,label,price_fen,period_days}]}` |
| `POST /api/membership/orders` `{plan_id}` | 建 `Order(pending)`,金额服务端快照 | `{order_no, plan_id, amount_fen, provider}` |
| `POST /api/membership/orders/{order_no}/pay` | mock 自助支付 → `_handle_paid_callback` | `{status:"paid", membership:{tier, expires_at}}`(幂等) |
| `POST /api/membership/callback` | 真实 webhook 入口(本期 mock 不经 HTTP) | `{ok:true}` |
| `GET /api/membership/orders` | 用户订单历史 | `[{order_no, plan_id, amount_fen, status, paid_at}]` |

**推荐端点变更**:换 `get_current_user`;by-ingredients 免费 → 403;其余 per-tier 上限,超额 402。响应 `remaining_free_calls` 保留(兼容),并加 `remaining_today` + `tier`。

`GET /api/credits/remaining` **弃用**(前端迁到 `/status`);端点暂留以免破坏旧客户端,返回不变。

---

## 10. 前端改动

### 10.1 类型(`frontend/lib/types.ts`)
- `User` 加 `tier: "free"|"vip"`、`membership_expires_at: string | null`。
- 新增 `MembershipStatus` / `Plan` / `Order`。

### 10.2 MembershipContext(`frontend/lib/membership-context.tsx`)
- **由现有 QuotaContext 演进**(不新建第二套):持有 `{tier, isVip, expiresAt, dailyQuota, remainingToday, plans, refresh, setRemainingToday}`;读 `GET /api/membership/status`;保留 `setRemaining` 乐观同步原语(计量调用后 `setRemainingToday(res.remaining_today)`,402 时置 0)。
- 挂 `(app)/layout.tsx` 的 provider 栈(原 QuotaProvider 位置)。

### 10.3 入口
- `components/nav/destinations.tsx`:加第 4 个 tab「会员」(Crown 图标)→ `/membership`。
- `components/nav/top-header.tsx`:右侧对**免费用户**加「👑 升级会员」小按钮(贴 QuotaChip)。

### 10.4 会员页(`frontend/app/(app)/membership/page.tsx`)
- **免费态**:月卡/年卡定价卡 + 权益清单(更高额度 / 解锁按食材 / …) + 「开通」→ `POST /orders` → mock 支付弹层(「确认支付 ¥18(模拟)」)→ `POST /pay` → 成功 toast + `refresh()`。
- **VIP 态**:有效期至 {date} / 剩余 N 天 + 权益 + 订单历史 + 「续费」。
- 复用 profile 页既有 `<SectionCard>` 视觉词汇。

### 10.5 升级触点(在现有 402/403 处加 CTA,不新建弹窗)
- `QuotaChip` 耗尽态:加「升级解锁」→ `/membership`。
- `app/(app)/page.tsx` 与 `by-ingredients/page.tsx` 的 `<QuotaExhaustedState>`:加主按钮「开通会员,解除限制」。
- by-ingredients 403(`err.status===403`):专属升级态「按食材搭配为会员专享」+ CTA(区别于 402 的"明日重置")。
- `ApiError` **不改**:支付走成功路径;403 靠 `.status` 判别,无需结构化 body。

---

## 11. 错误处理

| 场景 | 行为 |
|---|---|
| 402 额度耗尽 | 按 tier 文案(free 明日重置 / vip 今日已用完)+ 升级 CTA |
| 403 功能门禁(by-ingredients 免费) | 「会员专享」+ 升级态 |
| 支付失败 | order 留 `pending`,membership 不变;前端可重试(幂等) |
| 重复 webhook / 重复 pay | `_handle_paid_callback` 首行 `if status==paid: return` |
| 金额篡改 | 只认 `plan_id`,价格服务端取;客户端传价忽略 |
| 到期 | 每请求 `effective_tier` 现算,无陈旧态 |
| degrade | `refund_quota_slot` best-effort 减回;失败最多让用户少 1 次(罕见) |
| 并发建多单 | 允许多 `pending`;仅 `paid` 的激活;重复付费则会员天数叠加(罕见,用户已付) |

---

## 12. 测试策略 + DoD

### 12.1 后端(pytest,沿用 sqlite + ScriptedLLM)
- `tests/billing/test_plans.py`:plan 配置自洽(价/期/tier)。
- `tests/billing/test_membership.py`:`effective_tier`(active/expired/free)、`daily_quota_for_tier`、续费叠加(未到期续费不丢天数)。
- `tests/billing/test_gateway_mock.py`:`MockPaymentGateway` create/parse;`_handle_paid_callback` 幂等(重复 pay 不二次叠加)。
- `tests/billing/test_orders.py`:建单金额快照、pay→激活、双 pay 幂等、续费延长 `expires_at`。
- `tests/billing/test_quota_counter.py`:`reserve_quota_slot` 到顶不放行、原子自增、`refund_quota_slot` 减回;**并发竞态**(同 user cap=1,两线程恰好 1 放行)。
- `tests/recommend/test_by_ingredients_gate.py`:free → 403(不调 LLM);vip → 200。
- `tests/recommend/test_quota_per_tier.py`:free cap 3、vip cap 50、跨 tier 升级当天计数连续。
- 现有 recommend 测试随 counter 表 + `get_current_user` + 分阶段会话更新。
- `tests/routers/test_membership.py`:`/status`、`/orders`、`/pay`、`/orders` 历史的路由级测试。
- **无新增 `@pytest.mark.live`**(mock 支付不调 LLM/HTTP)。

### 12.2 前端(vitest + RTL)
- MembershipContext:`/status` 拉取、`setRemainingToday` 乐观更新。
- 会员页:免费态(定价卡 + 开通)/ VIP 态(有效期 + 续费)。
- by-ingredients 门禁:403 → 升级态。
- QuotaChip 耗尽态 → 升级 CTA。

### 12.3 DoD
- 数据模型 + 迁移跑通;`effective_tier`/计数表/网关/订单 全绿;
- 4 推荐端点 per-tier 上限 + by-ingredients 403 + 连接释放;
- `/api/membership/*` 全绿;mock 开通 → 会员生效 → 额度提升 → 按食材解锁;
- 前端:会员页 + 双入口 + 各 402/403 CTA;`npm run build` clean;
- 限流就位;key 不入库;测试全绿。

---

## 13. 迁移(Alembic,从 head `53e7da5a75c1`)

一个 revision:
1. `users` 加 `tier`(默认 `'free'`,NOT NULL)、`membership_expires_at`(tz,null)——存量用户走列默认即 free。
2. 建 `orders`、`daily_quota_usage`(PK `(user_id, usage_date)`,FK cascade)。
3. 索引:`orders.order_no` unique、`orders.user_id`、`orders(user_id, created_at)`。
4. **一次性回填**:`daily_quota_usage` 从当天 `credit_ledger` 计数初始化(`INSERT ... SELECT user_id, CURRENT_DATE, count(*) GROUP BY user_id`),避免部署当天计数清零让用户多薅一次。
5. `credit_ledger` 不动。

---

## 14. 任务拆分(SDD,全 opus)

1. **后端 - 模型与迁移**:枚举 + `users` 列 + `orders` + `daily_quota_usage` + plans 配置 + Alembic revision(含回填)。
2. **后端 - 会员与额度**:`effective_tier` / `daily_quota_for_tier` / `reserve_quota_slot` / `refund_quota_slot` / `activate_or_extend` + 测试。
3. **后端 - 支付网关与订单**:`PaymentGateway`/`MockPaymentGateway` + `_handle_paid_callback` + 订单 CRUD + 测试。
4. **后端 - API 与端点改造**:`/api/membership/*` 路由 + `get_current_user` + 4 推荐端点分阶段会话/per-tier/403 + 限流 + 测试。
5. **前端**:类型 + MembershipContext + 会员页 + 双入口 + 各 CTA + mock 支付弹层 + 测试。
6. **final review + live E2E(mock 开通→额度提升→按食材解锁)+ finish**。
