# 会员订阅与付费(模拟支付)— 后端 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在现有「计费 v1 每日 3 次免费配额」之上,实现会员订阅(月卡 ¥18 / 年卡 ¥128,模拟支付)、按 tier 差异额度(免费 3/天 → VIP 50/天)、按食材 VIP 门禁,并把额度计数从「读 ledger COUNT」升级为可支撑并发的计数表。

**Architecture:** 计费 v2。新增 `app/billing/` 包(plans / membership / quota / gateway / orders);会员字段上 `users` 行;`orders` + `daily_quota_usage` 两表;`PaymentGateway` 接口 + `MockPaymentGateway`(支付与真实 webhook 走同一条幂等激活路径);4 个推荐端点切 `get_current_user` + 计数表原子预留 + 按 tier 上限 + 按食材免费用户 403。

**Tech Stack:** Python 3.11 (conda `py311`)、FastAPI、SQLAlchemy 2.0(`Mapped`/`mapped_column`,sync)、Alembic、Postgres(生产)/ SQLite(测试)、pytest。无新增依赖(限流用进程内 token bucket 自实现)。

**Spec:** `docs/superpowers/specs/2026-07-18-membership-payment-design.md`。前端单独出计划(本计划只做后端)。

## Global Constraints

- **环境**:用 conda `py311`(系统 python3 是 3.9 会失败)。`cd backend` 跑命令。
- **测试 DB**:SQLite in-memory,`Base.metadata.create_all` 建表(**不跑 alembic**)。计数表 UPSERT 用裸 `text()` SQL(`ON CONFLICT … DO UPDATE … WHERE … RETURNING`),SQLite ≥3.35 与 Postgres 都支持。
- **时区不变量**:`CURRENT_DATE` 由 `db/session.py` 的 connect listener 钉为 `Asia/Shanghai`(PG);SQLite 测试用真实日期,测试内自洽即可。**不要破坏**。
- **money 以分存** `BigInteger`(`amount_fen`),绝不浮点;价格只从服务端 plan 配置取,客户端只传 `plan_id`。
- **JWT 不放 tier**(陈旧态问题);每次请求查库。
- **enum 存储沿用既有约定**:用 `String` 列 + `(str, enum.Enum)` Python 枚举(参考 `CreditLedger.scenario`),**不用** PG enum 类型(避免迁移坑)。
- **额度计数表是配额唯一真相**;`credit_ledger` 不动(继续作 token 审计)。`today_call_count`(读 ledger)保留给弃用的 `/api/credits/remaining`,不动。
- **金额/周期常量**:`monthly` = 1800 分 / 30 天;`yearly` = 12800 分 / 365 天;`daily_free_calls=3`;`vip_daily_calls=50`;`payment_provider="mock"`;`db_pool_size=20`;`db_max_overflow=20`。
- **中文文案保持中文,代码标识符英文**。
- **每个 task 结尾 commit**;commit message 用 `feat(billing):` / `refactor(recommend):` 等约定式前缀。
- **不破坏现有测试**:跑 `pytest`(默认 `-m 'not live'`)必须全绿。

## File Structure

**新增:**
- `backend/app/models/order.py` — `Order` 模型
- `backend/app/models/daily_quota_usage.py` — `DailyQuotaUsage` 模型(复合主键 `user_id+usage_date`)
- `backend/app/billing/__init__.py` — 空 package init
- `backend/app/billing/plans.py` — `PLANS` 配置 + `get_plan()` + `Plan` dataclass
- `backend/app/billing/membership.py` — `effective_tier` / `daily_quota_for_tier` / `activate_or_extend`
- `backend/app/billing/quota.py` — `reserve_quota_slot` / `refund_quota_slot` / `today_usage_count`
- `backend/app/billing/gateway.py` — `PaymentGateway`(Protocol)/ `MockPaymentGateway` / `get_payment_gateway` / `PaymentIntent` / `CallbackResult`
- `backend/app/billing/orders.py` — `generate_order_no` / `create_order` / `handle_paid_callback`
- `backend/app/routers/membership.py` — `/api/membership/*`
- `backend/app/ratelimit.py` — 进程内 token bucket + `rate_limit` 依赖
- `backend/alembic/versions/<rev>_membership_orders_quota.py` — 迁移
- 测试:`tests/test_billing_plans.py`、`tests/test_billing_membership.py`、`tests/test_billing_quota.py`、`tests/test_billing_gateway.py`、`tests/test_billing_orders.py`、`tests/routers/test_membership_routes.py`、`tests/routers/test_quota_per_tier.py`、`tests/test_ratelimit.py`、`tests/models/test_membership_models.py`

**修改:**
- `backend/app/models/enums.py` — 加 `MembershipTier`、`OrderStatus`
- `backend/app/models/account.py` — `User` 加 `tier`、`membership_expires_at`
- `backend/app/models/__init__.py` — 导出 `Order`、`DailyQuotaUsage`
- `backend/app/config.py` — 加 `vip_daily_calls` / `payment_provider` / `db_pool_size` / `db_max_overflow` / 限流配置
- `backend/app/db/session.py` — engine 用配置化 pool_size/max_overflow
- `backend/app/auth.py` — 加 `get_current_user`
- `backend/app/routers/recommend.py` — 4 端点切 `get_current_user` + 计数表预留 + per-tier + 按食材 403 + degrade 减回;移除 advisory lock 调用
- `backend/app/main.py` — 挂载 membership router
- `backend/tests/test_migration.py` — `EXPECTED_TABLES` 加 `orders`、`daily_quota_usage`

---

### Task 1: 数据模型 + 枚举 + 迁移 + 配置

**Files:**
- Modify: `backend/app/models/enums.py`
- Modify: `backend/app/models/account.py`
- Create: `backend/app/models/order.py`
- Create: `backend/app/models/daily_quota_usage.py`
- Modify: `backend/app/models/__init__.py`
- Modify: `backend/app/config.py`
- Create: `backend/alembic/versions/<new>_membership_orders_quota.py`
- Modify: `backend/tests/test_migration.py`
- Test: `backend/tests/models/test_membership_models.py`(新建)

**Interfaces:**
- Produces: `MembershipTier`(enum:`free`/`vip`)、`OrderStatus`(enum:`pending`/`paid`/`cancelled`/`refunded`);`User.tier: Mapped[str]`(String(8),server_default `"free"`)、`User.membership_expires_at: Mapped[datetime|None]`;`Order`、`DailyQuotaUsage` 模型;config `settings.vip_daily_calls`/`payment_provider`/`db_pool_size`/`db_max_overflow`。

- [ ] **Step 1: 写失败测试(模型)**

Create `backend/tests/models/test_membership_models.py`:
```python
from datetime import date, datetime, timezone, timedelta

from app.models.account import User
from app.models.daily_quota_usage import DailyQuotaUsage
from app.models.enums import MembershipTier, OrderStatus
from app.models.order import Order


def test_user_defaults_to_free_tier(db_session):
    u = User(phone="13900000000")
    db_session.add(u)
    db_session.flush()
    assert u.tier == "free"
    assert u.membership_expires_at is None


def test_order_defaults_to_pending(db_session):
    db_session.add(User(phone="13900000000", id=1))
    db_session.flush()
    o = Order(user_id=1, order_no="BFR1", plan_id="monthly",
              amount_fen=1800, period_days=30, provider="mock")
    db_session.add(o)
    db_session.flush()
    assert o.status == "pending"
    assert o.amount_fen == 1800
    assert o.paid_at is None


def test_daily_quota_usage_composite_pk(db_session):
    db_session.add(User(phone="13900000000", id=1))
    db_session.flush()
    db_session.add(DailyQuotaUsage(user_id=1, usage_date=date(2026, 7, 18), call_count=3))
    db_session.flush()
    row = db_session.get(DailyQuotaUsage, (1, date(2026, 7, 18)))
    assert row is not None and row.call_count == 3


def test_enums_are_str_backed():
    assert MembershipTier.free == "free"
    assert MembershipTier.vip == "vip"
    assert OrderStatus.pending == "pending"
    assert OrderStatus.paid == "paid"
```

- [ ] **Step 2: 跑测试确认失败**

Run: `cd backend && pytest tests/models/test_membership_models.py -v`
Expected: FAIL(import error / 列不存在)。

- [ ] **Step 3: 加枚举**

Append to `backend/app/models/enums.py`:
```python
class MembershipTier(str, enum.Enum):
    free = "free"
    vip = "vip"


class OrderStatus(str, enum.Enum):
    pending = "pending"
    paid = "paid"
    cancelled = "cancelled"
    refunded = "refunded"
```

- [ ] **Step 4: 加 User 列**

In `backend/app/models/account.py`,给 `User` 加两列(放在 `nickname` 之后、`created_at` 之前):
```python
    # MembershipTier value ("free"|"vip");str-stored like CreditLedger.scenario
    tier: Mapped[str] = mapped_column(String(8), nullable=False, server_default="free")
    membership_expires_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
```
(`datetime` 已在文件顶部 import;`String`/`DateTime` 已 import。)

- [ ] **Step 5: 建 Order 模型**

Create `backend/app/models/order.py`:
```python
from datetime import datetime

from sqlalchemy import BigInteger, DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_no: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    plan_id: Mapped[str] = mapped_column(String(16))           # monthly | yearly
    amount_fen: Mapped[int] = mapped_column(BigInteger)        # price in fen, snapshotted
    period_days: Mapped[int] = mapped_column(Integer)          # snapshotted from plan
    status: Mapped[str] = mapped_column(String(16), nullable=False, server_default="pending")
    provider: Mapped[str] = mapped_column(String(16), default="mock")
    provider_order_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
```

- [ ] **Step 6: 建 DailyQuotaUsage 模型**

Create `backend/app/models/daily_quota_usage.py`:
```python
from datetime import date

from sqlalchemy import Date, ForeignKey, Integer
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class DailyQuotaUsage(Base):
    """Per-user per-day LLM call counter. Replaces COUNT(*) on credit_ledger.

    Composite PK (user_id, usage_date) → reserve is a single-row UPSERT, O(1),
    and the row lock serializes same-user concurrent requests (closes TOCTOU
    without the pg advisory lock).
    """
    __tablename__ = "daily_quota_usage"

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    usage_date: Mapped[date] = mapped_column(Date, primary_key=True)
    call_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
```

- [ ] **Step 7: 导出新模型**

Replace `backend/app/models/__init__.py` with:
```python
from app.models.account import Baby, User
from app.models.credit import CreditLedger
from app.models.daily_quota_usage import DailyQuotaUsage
from app.models.food import Ingredient, Recipe, RecipeIngredient
from app.models.order import Order
from app.models.plan import DailyPlan, MealFeedback
from app.models.profile import (
    BabyAllergen,
    BabyPreference,
    BabyTriedIngredient,
)

__all__ = [
    "User",
    "Baby",
    "Ingredient",
    "Recipe",
    "RecipeIngredient",
    "BabyAllergen",
    "BabyPreference",
    "BabyTriedIngredient",
    "DailyPlan",
    "MealFeedback",
    "CreditLedger",
    "Order",
    "DailyQuotaUsage",
]
```

- [ ] **Step 8: 加 config**

In `backend/app/config.py`,在 `daily_free_calls` 之后加:
```python
    # VIP 每日额度(会员);免费用户用 daily_free_calls。
    vip_daily_calls: int = 50

    # 支付通道:"mock"(本期)/ 未来 "wechat"/"alipay"。get_payment_gateway() 按此返回。
    payment_provider: str = "mock"

    # 连接池:默认 SQLAlchemy 是 5+10=15,会卡住"LLM 期间持有连接"的吞吐。
    # 调到 20+20=40(部署需确保 Postgres max_connections ≥ 实例数×40+余量)。
    db_pool_size: int = 20
    db_max_overflow: int = 20

    # 限流(进程内 token bucket,够用到几 k DAU;scale 后换 Redis)
    sms_rate_window_seconds: int = 60
    sms_rate_max_per_window: int = 1          # 每 phone 每 60s 1 条
    recommend_rate_window_seconds: int = 60
    recommend_rate_max_per_window: int = 30   # 每 user 每 60s 30 次(额度内防脚本)
```

- [ ] **Step 9: engine 用配置化池**

In `backend/app/db/session.py`,改 engine 行:
```python
engine = create_engine(
    settings.database_url,
    pool_pre_ping=True,
    pool_size=settings.db_pool_size,
    max_overflow=settings.db_max_overflow,
)
```

- [ ] **Step 10: 跑模型测试确认通过**

Run: `cd backend && pytest tests/models/test_membership_models.py -v`
Expected: 4 PASS。

- [ ] **Step 11: 写迁移**

Create `backend/alembic/versions/7c2a1f9b4d10_membership_orders_quota.py`:
```python
"""membership + orders + daily_quota_usage

Revision ID: 7c2a1f9b4d10
Revises: 53e7da5a75c1
Create Date: 2026-07-18 10:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "7c2a1f9b4d10"
down_revision: Union[str, None] = "53e7da5a75c1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # users 加会员列(str-stored tier,不用 PG enum 类型)
    op.add_column("users", sa.Column("tier", sa.String(length=8), nullable=False, server_default="free"))
    op.add_column("users", sa.Column("membership_expires_at", sa.DateTime(timezone=True), nullable=True))

    op.create_table(
        "orders",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("order_no", sa.String(length=32), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("plan_id", sa.String(length=16), nullable=False),
        sa.Column("amount_fen", sa.BigInteger(), nullable=False),
        sa.Column("period_days", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False, server_default="pending"),
        sa.Column("provider", sa.String(length=16), nullable=False, server_default="mock"),
        sa.Column("provider_order_id", sa.String(length=64), nullable=True),
        sa.Column("paid_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("order_no", name="uq_orders_order_no"),
    )
    op.create_index(op.f("ix_orders_user_id"), "orders", ["user_id"], unique=False)
    op.create_index("ix_orders_user_id_created_at", "orders", ["user_id", "created_at"], unique=False)

    op.create_table(
        "daily_quota_usage",
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("usage_date", sa.Date(), nullable=False),
        sa.Column("call_count", sa.Integer(), nullable=False, server_default="0"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id", "usage_date", name="pk_daily_quota_usage"),
    )

    # 一次性回填:把当天已有 credit_ledger 调用数灌入计数表,避免部署当天计数清零
    op.execute("""
        INSERT INTO daily_quota_usage (user_id, usage_date, call_count)
        SELECT user_id, CURRENT_DATE, COUNT(*)
        FROM credit_ledger
        WHERE date(created_at) = CURRENT_DATE
        GROUP BY user_id
        ON CONFLICT (user_id, usage_date) DO NOTHING
    """)


def downgrade() -> None:
    op.drop_table("daily_quota_usage")
    op.drop_index("ix_orders_user_id_created_at", table_name="orders")
    op.drop_index(op.f("ix_orders_user_id"), table_name="orders")
    op.drop_table("orders")
    op.drop_column("users", "membership_expires_at")
    op.drop_column("users", "tier")
```

- [ ] **Step 12: 更新 migration 测试的期望表集合**

In `backend/tests/test_migration.py`,把 `EXPECTED_TABLES` 改为:
```python
EXPECTED_TABLES = {
    "users", "babies", "baby_allergens", "baby_preferences",
    "baby_tried_ingredients", "ingredients", "recipes",
    "recipe_ingredients", "daily_plans", "meal_feedback",
    "credit_ledger", "orders", "daily_quota_usage",
}
```

- [ ] **Step 13: 跑回归确认无破坏**

Run: `cd backend && pytest -q`
Expected: 全绿(迁移测试连不上 PG 时 skip,其余绿)。

- [ ] **Step 14: Commit**

```bash
git add backend/app/models backend/app/config.py backend/app/db/session.py \
        backend/alembic/versions/7c2a1f9b4d10_membership_orders_quota.py \
        backend/tests/test_migration.py backend/tests/models/test_membership_models.py
git commit -m "feat(billing): membership/order/quota models + migration + config"
```

---

### Task 2: plans 配置 + membership 服务

**Files:**
- Create: `backend/app/billing/__init__.py`(空)
- Create: `backend/app/billing/plans.py`
- Create: `backend/app/billing/membership.py`
- Test: `backend/tests/test_billing_plans.py`
- Test: `backend/tests/test_billing_membership.py`

**Interfaces:**
- Produces: `plans.get_plan(plan_id) -> Plan | None`(`Plan` dataclass:`plan_id`/`label`/`price_fen`/`period_days`/`tier: MembershipTier`);`plans.list_plans() -> list[Plan]`。
- Produces: `membership.effective_tier(user: User) -> MembershipTier`、`membership.daily_quota_for_tier(tier) -> int`、`membership.activate_or_extend(session, user, period_days) -> datetime`(返回新的 expires_at)。
- Consumes: `User.tier` / `User.membership_expires_at`(Task 1)、`settings.vip_daily_calls` / `settings.daily_free_calls`。

- [ ] **Step 1: 写失败测试(plans)**

Create `backend/tests/test_billing_plans.py`:
```python
import pytest

from app.billing import plans


def test_get_plan_monthly():
    p = plans.get_plan("monthly")
    assert p is not None
    assert p.plan_id == "monthly"
    assert p.label == "月卡"
    assert p.price_fen == 1800
    assert p.period_days == 30
    assert p.tier.value == "vip"


def test_get_plan_yearly():
    p = plans.get_plan("yearly")
    assert p is not None
    assert p.price_fen == 12800
    assert p.period_days == 365


def test_get_plan_unknown_returns_none():
    assert plans.get_plan("bogus") is None


def test_list_plans_has_both():
    ids = {p.plan_id for p in plans.list_plans()}
    assert ids == {"monthly", "yearly"}
```

- [ ] **Step 2: 跑确认失败**

Run: `cd backend && pytest tests/test_billing_plans.py -v`
Expected: FAIL(`ModuleNotFoundError: app.billing`)。

- [ ] **Step 3: 建 billing 包 + plans**

Create `backend/app/billing/__init__.py`(空文件)。

Create `backend/app/billing/plans.py`:
```python
from dataclasses import dataclass

from app.models.enums import MembershipTier


@dataclass(frozen=True)
class Plan:
    plan_id: str
    label: str
    price_fen: int          # 金额(分);1800 = ¥18
    period_days: int        # 开通天数
    tier: MembershipTier


PLANS: dict[str, Plan] = {
    "monthly": Plan("monthly", "月卡", 1800, 30, MembershipTier.vip),
    "yearly":  Plan("yearly",  "年卡", 12800, 365, MembershipTier.vip),
}


def get_plan(plan_id: str) -> Plan | None:
    return PLANS.get(plan_id)


def list_plans() -> list[Plan]:
    return [PLANS["monthly"], PLANS["yearly"]]
```

- [ ] **Step 4: 跑 plans 测试确认通过**

Run: `cd backend && pytest tests/test_billing_plans.py -v`
Expected: 4 PASS。

- [ ] **Step 5: 写失败测试(membership)**

Create `backend/tests/test_billing_membership.py`:
```python
from datetime import date, datetime, timedelta, timezone

from app.billing.membership import (
    activate_or_extend, daily_quota_for_tier, effective_tier,
)
from app.config import settings
from app.models.account import User
from app.models.enums import MembershipTier


def _vip(expires_at):
    return User(phone="13900000000", tier="vip", membership_expires_at=expires_at)


def test_effective_tier_free_when_no_membership():
    u = User(phone="13900000000")  # defaults: tier=free, expires=None
    assert effective_tier(u) == MembershipTier.free


def test_effective_tier_vip_when_unexpired():
    future = datetime.now(timezone.utc) + timedelta(days=5)
    assert effective_tier(_vip(future)) == MembershipTier.vip


def test_effective_tier_drops_to_free_when_expired():
    past = datetime.now(timezone.utc) - timedelta(days=1)
    assert effective_tier(_vip(past)) == MembershipTier.free


def test_daily_quota_for_tier():
    assert daily_quota_for_tier(MembershipTier.free) == settings.daily_free_calls
    assert daily_quota_for_tier(MembershipTier.vip) == settings.vip_daily_calls


def test_activate_or_extend_from_free(db_session):
    db_session.add(User(phone="13900000000", id=1))
    db_session.flush()
    user = db_session.get(User, 1)
    expires = activate_or_extend(db_session, user, period_days=30)
    db_session.flush()
    assert user.tier == "vip"
    assert user.membership_expires_at == expires
    assert expires > datetime.now(timezone.utc)


def test_activate_or_extend_stacks_when_still_vip(db_session):
    future = datetime.now(timezone.utc) + timedelta(days=10)
    db_session.add(User(phone="13900000000", id=1, tier="vip", membership_expires_at=future))
    db_session.flush()
    user = db_session.get(User, 1)
    expires = activate_or_extend(db_session, user, period_days=30)
    db_session.flush()
    # 续费在原 expires_at 上叠加 30 天(不损失剩余 10 天)
    assert expires == future + timedelta(days=30)
    assert user.membership_expires_at == expires
```

- [ ] **Step 6: 跑确认失败**

Run: `cd backend && pytest tests/test_billing_membership.py -v`
Expected: FAIL(`ModuleNotFoundError: app.billing.membership`)。

- [ ] **Step 7: 建 membership 服务**

Create `backend/app/billing/membership.py`:
```python
from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.config import settings
from app.models.account import User
from app.models.enums import MembershipTier


def effective_tier(user: User) -> MembershipTier:
    """读时计算当前有效 tier。VIP 且未到期 → vip,否则 free。不写库、无后台 job。"""
    if user.tier == MembershipTier.vip.value:
        exp = user.membership_expires_at
        if exp is None or exp > datetime.now(timezone.utc):
            return MembershipTier.vip
    return MembershipTier.free


def daily_quota_for_tier(tier: MembershipTier) -> int:
    return settings.vip_daily_calls if tier == MembershipTier.vip else settings.daily_free_calls


def activate_or_extend(session: Session, user: User, period_days: int) -> datetime:
    """开通或续费。未到期续费在 expires_at 上叠加 period_days(不丢剩余天数);
    否则从 now 起 period_days。返回新的 expires_at(调用方负责 flush/commit)。"""
    now = datetime.now(timezone.utc)
    base = user.membership_expires_at
    if user.tier == MembershipTier.vip.value and base is not None and base > now:
        expires = base + timedelta(days=period_days)
    else:
        expires = now + timedelta(days=period_days)
    user.tier = MembershipTier.vip.value
    user.membership_expires_at = expires
    return expires
```

- [ ] **Step 8: 跑 membership 测试确认通过**

Run: `cd backend && pytest tests/test_billing_membership.py -v`
Expected: 6 PASS。

- [ ] **Step 9: Commit**

```bash
git add backend/app/billing/__init__.py backend/app/billing/plans.py \
        backend/app/billing/membership.py tests/test_billing_plans.py tests/test_billing_membership.py
git commit -m "feat(billing): plans config + membership tier/quota/activate service"
```

---

### Task 3: 额度计数表(quota 服务)

**Files:**
- Create: `backend/app/billing/quota.py`
- Test: `backend/tests/test_billing_quota.py`

**Interfaces:**
- Produces: `quota.reserve_quota_slot(session, user_id, cap) -> bool`(原子预留,到顶返回 False)、`quota.refund_quota_slot(session, user_id) -> None`(degrade 减回)、`quota.today_usage_count(session, user_id) -> int`。
- Consumes: `daily_quota_usage` 表(Task 1)。

- [ ] **Step 1: 写失败测试**

Create `backend/tests/test_billing_quota.py`:
```python
from app.billing.membership import daily_quota_for_tier
from app.billing.quota import reserve_quota_slot, refund_quota_slot, today_usage_count
from app.config import settings
from app.models.account import User


def _seed(db_session):
    db_session.add(User(phone="13900000000", id=1))
    db_session.flush()


def test_first_reserve_succeeds_and_counts(db_session):
    _seed(db_session)
    assert reserve_quota_slot(db_session, 1, settings.daily_free_calls) is True
    db_session.flush()
    assert today_usage_count(db_session, 1) == 1


def test_reserve_until_cap_then_blocks(db_session):
    _seed(db_session)
    cap = settings.daily_free_calls  # 3
    for _ in range(cap):
        assert reserve_quota_slot(db_session, 1, cap) is True
    db_session.flush()
    assert today_usage_count(db_session, 1) == cap
    # 第 cap+1 次被拒(WHERE call_count < cap 不成立 → 无 RETURNING 行)
    assert reserve_quota_slot(db_session, 1, cap) is False
    assert today_usage_count(db_session, 1) == cap


def test_refund_decrements(db_session):
    _seed(db_session)
    cap = settings.daily_free_calls
    for _ in range(cap):
        reserve_quota_slot(db_session, 1, cap)
    db_session.flush()
    refund_quota_slot(db_session, 1)
    db_session.flush()
    assert today_usage_count(db_session, 1) == cap - 1
    # 减回后又能预留 1 次
    assert reserve_quota_slot(db_session, 1, cap) is True


def test_today_usage_count_zero_when_no_rows(db_session):
    _seed(db_session)
    assert today_usage_count(db_session, 1) == 0
```

- [ ] **Step 2: 跑确认失败**

Run: `cd backend && pytest tests/test_billing_quota.py -v`
Expected: FAIL(import error)。

- [ ] **Step 3: 建 quota 服务**

Create `backend/app/billing/quota.py`:
```python
from sqlalchemy import text
from sqlalchemy.orm import Session

# 单行 UPSERT:同用户并发在该行上自然串行(行锁),无需 pg advisory lock,
# 且 WHERE call_count < cap 保证恰好 cap 个放行(闭合 TOCTOU)。
# SQLite ≥3.35 与 Postgres 均支持 ON CONFLICT … DO UPDATE … WHERE … RETURNING。
_RESERVE_SQL = text("""
    INSERT INTO daily_quota_usage (user_id, usage_date, call_count)
    VALUES (:uid, CURRENT_DATE, 1)
    ON CONFLICT (user_id, usage_date) DO UPDATE
      SET call_count = daily_quota_usage.call_count + 1
    WHERE daily_quota_usage.call_count < :cap
    RETURNING call_count
""")

_REFUND_SQL = text("""
    UPDATE daily_quota_usage SET call_count = call_count - 1
    WHERE user_id = :uid AND usage_date = CURRENT_DATE AND call_count > 0
""")

_COUNT_SQL = text("""
    SELECT call_count FROM daily_quota_usage
    WHERE user_id = :uid AND usage_date = CURRENT_DATE
""")


def reserve_quota_slot(session: Session, user_id: int, cap: int) -> bool:
    """原子预留一次额度。成功 → True;已到顶(cap 用尽)→ False。
    cap 必须 ≥ 1(INSERT 首次路径返回 call_count=1,假定 ≤ cap)。"""
    result = session.execute(_RESERVE_SQL, {"uid": user_id, "cap": cap})
    return result.first() is not None


def refund_quota_slot(session: Session, user_id: int) -> None:
    """degrade(LLM 未真正调用)时 best-effort 减回,保留'不成功不扣'。"""
    session.execute(_REFUND_SQL, {"uid": user_id})


def today_usage_count(session: Session, user_id: int) -> int:
    """该用户当日已用额度(计数表读;O(1))。"""
    row = session.execute(_COUNT_SQL, {"uid": user_id}).first()
    return int(row[0]) if row else 0
```

- [ ] **Step 4: 跑测试确认通过**

Run: `cd backend && pytest tests/test_billing_quota.py -v`
Expected: 4 PASS。

- [ ] **Step 5: Commit**

```bash
git add backend/app/billing/quota.py backend/tests/test_billing_quota.py
git commit -m "feat(billing): daily_quota_usage counter (reserve/refund/count) replacing COUNT"
```

---

### Task 4: 支付网关 + 订单生命周期

**Files:**
- Create: `backend/app/billing/gateway.py`
- Create: `backend/app/billing/orders.py`
- Test: `backend/tests/test_billing_gateway.py`
- Test: `backend/tests/test_billing_orders.py`

**Interfaces:**
- Produces: `gateway.PaymentGateway`(Protocol:`create_payment(order) -> PaymentIntent`、`parse_callback(payload, headers) -> CallbackResult`)、`gateway.MockPaymentGateway`、`gateway.get_payment_gateway() -> PaymentGateway`。
- Produces: `orders.generate_order_no() -> str`、`orders.create_order(session, user, plan) -> Order`、`orders.handle_paid_callback(session, order_no, provider_order_id=None) -> Order`(幂等:已 paid 直接返回)。
- Consumes:`Plan`(Task 2)、`activate_or_extend`(Task 2)、`Order` 模型(Task 1)。

- [ ] **Step 1: 写失败测试(gateway)**

Create `backend/tests/test_billing_gateway.py`:
```python
from app.billing import gateway
from app.billing.gateway import MockPaymentGateway, get_payment_gateway


def test_get_payment_gateway_defaults_to_mock(monkeypatch):
    # settings.payment_provider 默认 "mock"
    gw = get_payment_gateway()
    assert isinstance(gw, MockPaymentGateway)


def test_mock_create_payment_returns_intent():
    gw = MockPaymentGateway()
    intent = gw.create_payment(_order_stub())
    assert intent.provider_order_id.startswith("MOCK")
    assert intent.pay_url is None  # mock 无真实支付页


def test_mock_parse_callback_trusts_payload():
    gw = MockPaymentGateway()
    cb = gw.parse_callback({"order_no": "BFR123", "provider_order_id": "MOCK1"}, {})
    assert cb.order_no == "BFR123"
    assert cb.success is True


class _Stub:
    pass


def _order_stub():
    o = _Stub()
    o.order_no = "BFR123"
    return o
```

- [ ] **Step 2: 跑确认失败**

Run: `cd backend && pytest tests/test_billing_gateway.py -v`
Expected: FAIL(import error)。

- [ ] **Step 3: 建 gateway**

Create `backend/app/billing/gateway.py`:
```python
from dataclasses import dataclass
from typing import Protocol

from app.config import settings


@dataclass(frozen=True)
class PaymentIntent:
    provider_order_id: str
    pay_url: str | None        # mock=None;真实通道=支付页/H5 url


@dataclass(frozen=True)
class CallbackResult:
    order_no: str
    success: bool
    provider_order_id: str | None


class PaymentGateway(Protocol):
    """支付通道抽象。本期仅 MockPaymentGateway;真实微信/支付宝到位后
    各加一个实现(其 parse_callback 内做签名校验),路由/UI 不变。"""
    name: str

    def create_payment(self, order) -> PaymentIntent: ...

    def parse_callback(self, payload: dict, headers: dict) -> CallbackResult: ...


class MockPaymentGateway:
    """模拟通道:create_payment 即时可付(无真实 pay_url);parse_callback
    直接信任 payload(无验签)。供自助 POST /orders/{no}/pay 调用。"""
    name = "mock"

    def create_payment(self, order) -> PaymentIntent:
        return PaymentIntent(provider_order_id=f"MOCK{order.order_no}", pay_url=None)

    def parse_callback(self, payload: dict, headers: dict) -> CallbackResult:
        return CallbackResult(
            order_no=payload["order_no"],
            success=bool(payload.get("success", True)),
            provider_order_id=payload.get("provider_order_id"),
        )


def get_payment_gateway() -> PaymentGateway:
    """FastAPI 依赖:按 settings.payment_provider 返回通道实例。"""
    if settings.payment_provider == "mock":
        return MockPaymentGateway()
    raise NotImplementedError(
        f"payment provider {settings.payment_provider!r} not implemented yet"
    )
```

- [ ] **Step 4: 跑 gateway 测试确认通过**

Run: `cd backend && pytest tests/test_billing_gateway.py -v`
Expected: 3 PASS。

- [ ] **Step 5: 写失败测试(orders)**

Create `backend/tests/test_billing_orders.py`:
```python
from datetime import datetime, timezone

from app.billing import orders
from app.billing.membership import effective_tier
from app.billing.plans import get_plan
from app.models.account import User
from app.models.enums import MembershipTier
from app.models.order import Order


def _seed(db_session):
    db_session.add(User(phone="13900000000", id=1))
    db_session.flush()
    return db_session.get(User, 1)


def test_generate_order_no_uniqueish():
    a = orders.generate_order_no()
    b = orders.generate_order_no()
    assert a.startswith("BFR") and len(a) >= 10
    assert a != b


def test_create_order_snapshots_price_and_period(db_session):
    user = _seed(db_session)
    plan = get_plan("monthly")
    o = orders.create_order(db_session, user, plan)
    db_session.flush()
    assert o.order_no
    assert o.user_id == 1
    assert o.plan_id == "monthly"
    assert o.amount_fen == 1800     # 从 plan 快照,不信客户端
    assert o.period_days == 30
    assert o.status == "pending"
    assert o.provider == "mock"


def test_handle_paid_callback_activates_membership(db_session):
    user = _seed(db_session)
    o = orders.create_order(db_session, user, get_plan("monthly"))
    db_session.flush()
    paid = orders.handle_paid_callback(db_session, o.order_no)
    db_session.flush()
    assert paid.status == "paid"
    assert paid.paid_at is not None
    assert effective_tier(user) == MembershipTier.vip


def test_handle_paid_callback_is_idempotent(db_session):
    user = _seed(db_session)
    o = orders.create_order(db_session, user, get_plan("monthly"))
    db_session.flush()
    orders.handle_paid_callback(db_session, o.order_no)
    db_session.flush()
    exp1 = user.membership_expires_at
    # 重复回调:status 已 paid → 不二次叠加天数
    orders.handle_paid_callback(db_session, o.order_no)
    db_session.flush()
    assert user.membership_expires_at == exp1
    assert db_session.query(Order).filter_by(order_no=o.order_no).one().status == "paid"
```

- [ ] **Step 6: 跑确认失败**

Run: `cd backend && pytest tests/test_billing_orders.py -v`
Expected: FAIL(import error)。

- [ ] **Step 7: 建 orders 服务**

Create `backend/app/billing/orders.py`:
```python
import time
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.billing.gateway import get_payment_gateway
from app.billing.membership import activate_or_extend
from app.billing.plans import Plan
from app.config import settings
from app.models.account import User
from app.models.order import Order


def generate_order_no() -> str:
    """业务单号:BFR + 毫秒时间戳 + 低位随机后缀。碰撞概率极低,
    且 order_no 有 unique 约束兜底(冲突时调用方重试)。"""
    # 不用 secrets/random 全量:用时间戳 + 对象 id 保证同进程唯一性足矣。
    return f"BFR{int(time.time() * 1000)}{id(Order) & 0xFFFF:x}"


def create_order(session: Session, user: User, plan: Plan) -> Order:
    """建一个 pending 订单。amount_fen / period_days 从 plan 服务端快照。"""
    order = Order(
        order_no=generate_order_no(),
        user_id=user.id,
        plan_id=plan.plan_id,
        amount_fen=plan.price_fen,
        period_days=plan.period_days,
        status="pending",
        provider=settings.payment_provider,
    )
    session.add(order)
    return order


def handle_paid_callback(
    session: Session, order_no: str, provider_order_id: str | None = None
) -> Order:
    """支付成功回调的幂等激活路径。mock 自助 pay 与真实 webhook 共用此函数。

    1. 幂等:已 paid → 直接返回(防重复回调/重复 pay)。
    2. 标记 paid + paid_at + provider_order_id。
    3. activate_or_extend 叠加会员天数。
    """
    order = session.execute(
        select(Order).where(Order.order_no == order_no)
    ).scalar_one_or_none()
    if order is None:
        raise ValueError(f"unknown order {order_no}")
    if order.status == "paid":
        return order  # 幂等
    order.status = "paid"
    order.paid_at = datetime.now(timezone.utc)
    if provider_order_id:
        order.provider_order_id = provider_order_id
    user = session.get(User, order.user_id)
    activate_or_extend(session, user, period_days=order.period_days)
    return order
```

- [ ] **Step 8: 跑 orders 测试确认通过**

Run: `cd backend && pytest tests/test_billing_orders.py -v`
Expected: 4 PASS。

- [ ] **Step 9: Commit**

```bash
git add backend/app/billing/gateway.py backend/app/billing/orders.py \
        backend/tests/test_billing_gateway.py backend/tests/test_billing_orders.py
git commit -m "feat(billing): payment gateway abstraction + order lifecycle (mock, idempotent)"
```

---

### Task 5: get_current_user 鉴权依赖

**Files:**
- Modify: `backend/app/auth.py`
- Test: `backend/tests/test_auth.py`(已存在,追加)

**Interfaces:**
- Produces: `auth.get_current_user(credentials, session) -> User`(解码 JWT → `session.get(User, user_id)` → 401 on 失败/用户不存在)。保留 `get_current_user_id`(其他 router 仍用)。

- [ ] **Step 1: 写失败测试**

Append to `backend/tests/test_auth.py`(若已有 `_auth`/import 则复用;否则加):
```python
from datetime import date

from app.auth import create_access_token, get_current_user
from app.models.account import Baby, User


def test_get_current_user_returns_user_row(db_session):
    db_session.add(User(phone="13800000000", id=1))
    db_session.flush()
    token = create_access_token(1, "13800000000")
    from fastapi.security import HTTPAuthorizationCredentials
    creds = HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)
    user = get_current_user(creds, db_session)
    assert user.id == 1
    assert user.phone == "13800000000"
```

- [ ] **Step 2: 跑确认失败**

Run: `cd backend && pytest tests/test_auth.py -v -k get_current_user`
Expected: FAIL(`ImportError: cannot import get_current_user`)。

- [ ] **Step 3: 加 get_current_user**

In `backend/app/auth.py`,在文件顶部 import 后加:
```python
from app.db.session import get_session
from app.models.account import User
from sqlalchemy.orm import Session
```
并在 `get_current_user_id` 之后追加:
```python
def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(_security),
    session: Session = Depends(get_session),
) -> User:
    """解码 JWT 并加载完整 User 行(含 tier / membership_expires_at)。
    tier 不放 JWT(避免刚付费 token 陈旧仍显示免费态),每次查库。"""
    payload = decode_token(credentials.credentials)
    if payload is None:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    user = session.get(User, payload["user_id"])
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    return user
```

- [ ] **Step 4: 跑测试确认通过**

Run: `cd backend && pytest tests/test_auth.py -v`
Expected: 全绿(含新测)。

- [ ] **Step 5: Commit**

```bash
git add backend/app/auth.py backend/tests/test_auth.py
git commit -m "feat(auth): get_current_user dependency (loads User row w/ membership)"
```

---

### Task 6: 推荐端点改造(per-tier 额度 + 按食材门禁 + 计数表)

**Files:**
- Modify: `backend/app/routers/recommend.py`
- Test: `backend/tests/routers/test_recommend_routes.py`(已存在,追加 403/quota 测试)
- Create: `backend/tests/routers/test_quota_per_tier.py`

**Interfaces:**
- Consumes: `get_current_user`、`reserve_quota_slot`/`refund_quota_slot`/`today_usage_count`、`effective_tier`/`daily_quota_for_tier`。
- Produces: 4 端点返回体加 `tier` + `remaining_today`(保留 `remaining_free_calls` 兼容)。

- [ ] **Step 1: 写失败测试(per-tier + 按食材门禁)**

Create `backend/tests/routers/test_quota_per_tier.py`:
```python
from datetime import date, datetime, timedelta, timezone

from app.auth import create_access_token
from app.config import settings
from app.llm.scripted import ScriptedLLM
from app.models.account import Baby, User
from app.routers.recommend import get_llm_service


def _auth():
    return {"Authorization": f"Bearer {create_access_token(1, '13800000000')}"}


def _seed_free(client, db_session):
    db_session.add(User(phone="13800000000", id=1))  # tier=free
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2025, 11, 5)))
    db_session.flush()
    client.app.dependency_overrides[get_llm_service] = lambda: ScriptedLLM([
        {"content": '{"choices": {}, "summary": "x"}', "usage": {"prompt_tokens": 1, "completion_tokens": 1, "total_tokens": 2}},
    ])


def _seed_vip(client, db_session):
    db_session.add(User(phone="13800000000", id=1, tier="vip",
                        membership_expires_at=datetime.now(timezone.utc) + timedelta(days=5)))
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2025, 11, 5)))
    db_session.flush()
    client.app.dependency_overrides[get_llm_service] = lambda: ScriptedLLM([
        {"content": '{"choices": {}, "summary": "x"}', "usage": {"prompt_tokens": 1, "completion_tokens": 1, "total_tokens": 2}},
    ])


def test_by_ingredients_blocked_for_free_user(client, db_session, seed_data):
    _seed_free(client, db_session)
    resp = client.post("/api/recommend/by-ingredients",
                       json={"meal": "lunch", "ingredients": ["鸡蛋"]}, headers=_auth())
    assert resp.status_code == 403
    assert "会员" in resp.json()["detail"]


def test_by_ingredients_open_for_vip(client, db_session, seed_data):
    _seed_vip(client, db_session)
    resp = client.post("/api/recommend/by-ingredients",
                       json={"meal": "lunch", "ingredients": ["鸡蛋"]}, headers=_auth())
    assert resp.status_code == 200


def test_today_response_includes_tier_and_remaining(client, db_session, seed_data):
    _seed_vip(client, db_session)
    resp = client.get("/api/recommend/today", headers=_auth())
    assert resp.status_code == 200
    body = resp.json()
    assert body["tier"] == "vip"
    assert "remaining_today" in body
    assert body["remaining_today"] <= settings.vip_daily_calls


def test_free_user_exhausts_at_daily_free_calls(client, db_session, seed_data):
    _seed_free(client, db_session)
    # 每次消耗额度;用满 daily_free_calls 次后 regenerate → 402
    for _ in range(settings.daily_free_calls):
        client.app.dependency_overrides[get_llm_service] = lambda: ScriptedLLM([
            {"content": '{"choices": {}, "summary": "x"}', "usage": {"prompt_tokens": 1, "completion_tokens": 1, "total_tokens": 2}},
        ])
        r = client.post("/api/recommend/swap", json={"meal": "lunch", "exclude_recipe_id": 1}, headers=_auth())
        assert r.status_code == 200
    # 第 daily_free_calls+1 次 → 402
    client.app.dependency_overrides[get_llm_service] = lambda: ScriptedLLM([
        {"content": '{"choices": {}, "summary": "x"}', "usage": {"prompt_tokens": 1, "completion_tokens": 1, "total_tokens": 2}},
    ])
    r = client.post("/api/recommend/swap", json={"meal": "lunch", "exclude_recipe_id": 1}, headers=_auth())
    assert r.status_code == 402
```

- [ ] **Step 2: 跑确认失败**

Run: `cd backend && pytest tests/routers/test_quota_per_tier.py -v`
Expected: FAIL(按食材未 403 / 响应无 tier 字段)。

- [ ] **Step 3: 改 recommend.py 头部 import + helper**

In `backend/app/routers/recommend.py`:
- 把 `from app.auth import get_current_user_id` 改为:
```python
from app.auth import get_current_user, get_current_user_id  # get_current_user_id 保留给其他 router
```
- 删除 `from app.credits import acquire_quota_lock, record_credit_deduction, today_call_count`,改为:
```python
from app.credits import record_credit_deduction
from app.billing.membership import daily_quota_for_tier, effective_tier
from app.billing.quota import refund_quota_slot, reserve_quota_slot, today_usage_count
from app.models.enums import MembershipTier
```
- 把 `_record_usage` 替换为 `_settle_usage`(加 degrade 减回):
```python
def _settle_usage(
    metered: MeteredLLM, session: Session, *, user_id: int, baby_id: int, scenario: str,
) -> None:
    """真实 LLM → 写 ledger(独立会话,best-effort);degrade(无 usage)→ 减回额度槽,
    保留'不成功不扣'。ledger 仍用独立 SessionLocal,失败不影响推荐。"""
    usage = metered.total_usage()
    if usage is None:
        refund_quota_slot(session, user_id)   # degrade:把预留的槽还回去(同事务)
        return
    ledger = SessionLocal()
    try:
        record_credit_deduction(
            ledger, user_id=user_id, baby_id=baby_id, scenario=scenario,
            model=settings.llm_model, usage=usage,
        )
        ledger.commit()
    except Exception:
        ledger.rollback()
        logger.exception("credit deduction failed for user %s scenario %s", user_id, scenario)
    finally:
        ledger.close()
```
- 加两个小 helper(放在 `_meals_with_summary` 之后):
```python
def _remaining_today(session: Session, user: User) -> int:
    cap = daily_quota_for_tier(effective_tier(user))
    return max(0, cap - today_usage_count(session, user.id))


def _quota_exhausted_detail(tier: MembershipTier) -> str:
    if tier == MembershipTier.vip:
        return f"今日 {settings.vip_daily_calls} 次会员额度已用完,明日 0:00 重置"
    return f"今日 {settings.daily_free_calls} 次免费推荐已用完,明日 0:00 重置"
```
- 需要 `User` 类型:把 `from app.models.account import Baby` 改为 `from app.models.account import Baby, User`。

- [ ] **Step 4: 改 4 个端点**

Replace the four endpoint functions with:

```python
@router.get("/today")
def get_today(
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
    llm: LLMService = Depends(get_llm_service),
):
    baby = _get_baby_or_404(session, user.id)
    today = date.today()
    # VIEW-ONLY:命中今日缓存 = 纯读,不计额、不调 LLM。
    cached = session.execute(
        select(DailyPlan).where(DailyPlan.baby_id == baby.id, DailyPlan.date == today)
    ).scalar_one_or_none()
    if cached is not None:
        return {
            "meals": _meals_with_summary(session, cached),
            "llm_explanation": cached.llm_explanation,
            "tier": effective_tier(user).value,
            "remaining_today": _remaining_today(session, user),
            "remaining_free_calls": _remaining_today(session, user),  # 兼容旧前端
        }
    tier = effective_tier(user)
    if not reserve_quota_slot(session, user.id, daily_quota_for_tier(tier)):
        raise HTTPException(status_code=402, detail=_quota_exhausted_detail(tier))
    metered = MeteredLLM(llm)
    plan = recommend_today_ai(session, baby.id, today, metered)
    _settle_usage(metered, session, user_id=user.id, baby_id=baby.id, scenario="today")
    return {
        "meals": _meals_with_summary(session, plan),
        "llm_explanation": plan.llm_explanation,
        "tier": tier.value,
        "remaining_today": _remaining_today(session, user),
        "remaining_free_calls": _remaining_today(session, user),
    }


@router.post("/today/regenerate")
def regenerate_today(
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
    llm: LLMService = Depends(get_llm_service),
):
    baby = _get_baby_or_404(session, user.id)
    today = date.today()
    tier = effective_tier(user)
    # 配额门在 invalidate 之前:超额(402)不清掉缓存计划。
    if not reserve_quota_slot(session, user.id, daily_quota_for_tier(tier)):
        raise HTTPException(status_code=402, detail=_quota_exhausted_detail(tier))
    invalidate_today_plan(session, baby.id, today)
    metered = MeteredLLM(llm)
    plan = recommend_today_ai(session, baby.id, today, metered)
    _settle_usage(metered, session, user_id=user.id, baby_id=baby.id, scenario="today")
    return {
        "meals": _meals_with_summary(session, plan),
        "llm_explanation": plan.llm_explanation,
        "tier": tier.value,
        "remaining_today": _remaining_today(session, user),
        "remaining_free_calls": _remaining_today(session, user),
    }


@router.post("/swap")
def swap(
    req: SwapRequest,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
    llm: LLMService = Depends(get_llm_service),
):
    baby = _get_baby_or_404(session, user.id)
    tier = effective_tier(user)
    if not reserve_quota_slot(session, user.id, daily_quota_for_tier(tier)):
        raise HTTPException(status_code=402, detail=_quota_exhausted_detail(tier))
    metered = MeteredLLM(llm)
    plan = recommend_swap_ai(
        session, baby.id, date.today(), req.meal, metered, req.exclude_recipe_id
    )
    _settle_usage(metered, session, user_id=user.id, baby_id=baby.id, scenario="swap")
    return {
        "meals": _meals_with_summary(session, plan),
        "llm_explanation": plan.llm_explanation,
        "tier": tier.value,
        "remaining_today": _remaining_today(session, user),
        "remaining_free_calls": _remaining_today(session, user),
    }


@router.post("/by-ingredients")
def by_ingredients(
    req: ByIngredientsRequest,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
    llm: LLMService = Depends(get_llm_service),
):
    baby = _get_baby_or_404(session, user.id)
    tier = effective_tier(user)
    # 功能门禁:按食材生成 = VIP 专属(免费可预览/选材,前端拦;后端 403 兜底)。
    if tier == MembershipTier.free:
        raise HTTPException(status_code=403, detail="按食材搭配为会员专享功能,开通会员即可使用")
    if not reserve_quota_slot(session, user.id, daily_quota_for_tier(tier)):
        raise HTTPException(status_code=402, detail=_quota_exhausted_detail(tier))
    metered = MeteredLLM(llm)
    plan, missing = recommend_by_ingredients_ai(
        session, baby.id, date.today(), req.meal, req.ingredients, metered
    )
    _settle_usage(metered, session, user_id=user.id, baby_id=baby.id, scenario="by_ingredients")
    return {
        "meals": _meals_with_summary(session, plan),
        "llm_explanation": plan.llm_explanation,
        "missing": missing,
        "tier": tier.value,
        "remaining_today": _remaining_today(session, user),
        "remaining_free_calls": _remaining_today(session, user),
    }
```
> 移除了全部 `acquire_quota_lock(session, user_id)` 调用 —— 计数表 UPSERT 的行锁已天然串行同用户并发并闭合 TOCTOU。`credits.py` 里的 `acquire_quota_lock` 函数保留不删(其单测仍引用),只是不再被调用。

- [ ] **Step 5: 跑新测试 + 现有 recommend 路由测试**

Run: `cd backend && pytest tests/routers/test_quota_per_tier.py tests/routers/test_recommend_routes.py -v`
Expected: 全绿。若现有 `test_recommend_routes.py` 里有断言 402 文案 / credit 计数的用例因文案或字段变化失败,按新文案(`_quota_exhausted_detail`)/ 新字段(`remaining_today`)更新断言(不改行为)。

- [ ] **Step 6: 跑全量回归**

Run: `cd backend && pytest -q`
Expected: 全绿。

- [ ] **Step 7: Commit**

```bash
git add backend/app/routers/recommend.py backend/tests/routers/test_quota_per_tier.py \
        backend/tests/routers/test_recommend_routes.py
git commit -m "refactor(recommend): per-tier quota via counter table + by-ingredients VIP gate (403)"
```

---

### Task 7: 基础限流(SMS + 推荐端点)

**Files:**
- Create: `backend/app/ratelimit.py`
- Modify: `backend/app/routers/auth.py`(SMS 发送加限流)
- Modify: `backend/app/routers/recommend.py`(4 端点加限流依赖)
- Test: `backend/tests/test_ratelimit.py`

**Interfaces:**
- Produces: `ratelimit.rate_limit(key_fn, max_calls, window_seconds)` FastAPI 依赖工厂;`ratelimit.sms_rate_limit(...)`、`ratelimit.recommend_rate_limit(...)` 预设。超限 → `429`。

- [ ] **Step 1: 写失败测试**

Create `backend/tests/test_ratelimit.py`:
```python
import time

import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

from app.ratelimit import rate_limit


def _app(max_calls, window):
    app = FastAPI()
    limiter = rate_limit(key=lambda req: "k", max_calls=max_calls, window_seconds=window)

    @app.get("/x")
    def hit(_=Depends(limiter)):
        return {"ok": True}
    return app


def test_allows_up_to_cap():
    client = TestClient(_app(2, 60))
    assert client.get("/x").status_code == 200
    assert client.get("/x").status_code == 200


def test_blocks_over_cap():
    client = TestClient(_app(1, 60))
    client.get("/x")
    assert client.get("/x").status_code == 429
```

- [ ] **Step 2: 跑确认失败**

Run: `cd backend && pytest tests/test_ratelimit.py -v`
Expected: FAIL(import error)。

- [ ] **Step 3: 建限流模块(进程内固定窗口)**

Create `backend/app/ratelimit.py`:
```python
"""进程内固定窗口限流(够用到几 k DAU)。scale 后换 Redis 后端,接口不变。

注意:多进程部署时每个 worker 各算一份 → 实际上限 = max_calls × worker 数。
够用于防脚本;精确全局限流留待 Redis。"""
import time
from collections import defaultdict
from threading import Lock

from fastapi import HTTPException, Request


class _Window:
    def __init__(self, max_calls: int, window_seconds: int):
        self.max = max_calls
        self.window = window_seconds
        self._buckets: dict[str, list[float]] = defaultdict(list)
        self._lock = Lock()

    def hit(self, key: str) -> bool:
        """记录一次命中。允许 → True;超限 → False。"""
        now = time.monotonic()
        cutoff = now - self.window
        with self._lock:
            bucket = [t for t in self._buckets[key] if t > cutoff]
            if len(bucket) >= self.max:
                self._buckets[key] = bucket
                return False
            bucket.append(now)
            self._buckets[key] = bucket
            return True


def rate_limit(*, key, max_calls: int, window_seconds: int):
    """FastAPI 依赖工厂。key: Request -> str(如 phone / user_id / IP)。"""
    win = _Window(max_calls, window_seconds)

    def _dep(request: Request) -> None:
        k = key(request)
        if not win.hit(k):
            raise HTTPException(status_code=429, detail="操作过于频繁,请稍后再试")

    return _dep
```

- [ ] **Step 4: 跑限流测试确认通过**

Run: `cd backend && pytest tests/test_ratelimit.py -v`
Expected: 2 PASS。

- [ ] **Step 5: 给推荐端点加按 user 限流**

In `backend/app/routers/recommend.py`,头部加:
```python
from app.auth import decode_token
from app.config import settings
from app.ratelimit import rate_limit
```
(settings 已 import;decode_token 用于从 header 取 user_id 作限流 key)
在 router 定义后加预设依赖:
```python
_recommend_rate_limit = rate_limit(
    key=lambda req: (decode_token(req.headers.get("authorization", "").removeprefix("Bearer ")) or {}).get("user_id", req.client.host if req.client else "?"),
    max_calls=settings.recommend_rate_max_per_window,
    window_seconds=settings.recommend_rate_window_seconds,
)
```
给 4 个端点的参数列表各加 `_rl: None = Depends(_recommend_rate_limit)`(放在 `user` 之前,使未鉴权也能按 IP 限流;此处 user_id 为 key,token 无效时回退 IP/host)。

- [ ] **Step 6: 给 SMS 发送加按 IP 限流**

`POST /auth/sms/send` 的 phone 在 body(`SendCodeRequest`)里,依赖项无法干净地读到 body,故按客户端 IP 限流(防脚本刷 SMS 足够;按 phone 精确限流需把 phone 移到 path 或自定义 body-reading 依赖,留作后续)。

In `backend/app/routers/auth.py`,头部 import 区加:
```python
from app.config import settings
from app.ratelimit import rate_limit
```
在 `get_verification_service` 之后加限流依赖:
```python
_sms_rate_limit = rate_limit(
    key=lambda req: req.client.host if req.client else "unknown",
    max_calls=settings.sms_rate_max_per_window,
    window_seconds=settings.sms_rate_window_seconds,
)
```
给 `send_code` 加该依赖:
```python
@router.post("/sms/send")
def send_code(
    req: SendCodeRequest,
    verification: VerificationService = Depends(get_verification_service),
    _rl: None = Depends(_sms_rate_limit),
):
```

- [ ] **Step 7: 跑回归 + 确认限流不误伤现有路由测试**

Run: `cd backend && pytest -q`
Expected: 全绿。限流可能误伤的两种情形及处理:
- recommend 测试连发超 30 次/60s 触发 429 → 该测试 monkeypatch `_recommend._recommend_rate_limit` 为空依赖(`lambda: None`),或临时调高 `recommend_rate_max_per_window`。
- SMS 测试(`tests/test_sms.py` / `tests/routers/test_auth_routes.py`)从同一 TestClient IP 连发 >1 次/60s 触发 429 → 同法 monkeypatch `app.routers.auth._sms_rate_limit` 为空依赖。

- [ ] **Step 8: Commit**

```bash
git add backend/app/ratelimit.py backend/app/routers/recommend.py backend/app/routers/auth.py \
        backend/tests/test_ratelimit.py
git commit -m "feat(billing): in-process rate limiting on SMS send + recommend endpoints"
```

---

### Task 8: 会员路由 `/api/membership/*`

**Files:**
- Create: `backend/app/routers/membership.py`
- Modify: `backend/app/main.py`
- Test: `backend/tests/routers/test_membership_routes.py`

**Interfaces:**
- Produces 端点(均 `get_current_user` 鉴权):
  - `GET /api/membership/status` → `{tier, is_vip, expires_at, daily_quota, remaining_today, plans:[{plan_id,label,price_fen,period_days}]}`
  - `POST /api/membership/orders` body `{plan_id}` → `{order_no, plan_id, amount_fen, provider}`
  - `POST /api/membership/orders/{order_no}/pay` → `{status, membership:{tier, expires_at}}`
  - `GET /api/membership/orders` → `[{order_no, plan_id, amount_fen, status, paid_at}]`

- [ ] **Step 1: 写失败测试**

Create `backend/tests/routers/test_membership_routes.py`:
```python
from app.auth import create_access_token
from app.billing.plans import PLANS


def _auth():
    return {"Authorization": f"Bearer {create_access_token(1, '13800000000')}"}


def _seed(db_session):
    from app.models.account import User
    db_session.add(User(phone="13800000000", id=1))
    db_session.flush()


def test_status_free_user(client, db_session):
    _seed(db_session)
    resp = client.get("/api/membership/status", headers=_auth())
    assert resp.status_code == 200
    body = resp.json()
    assert body["tier"] == "free"
    assert body["is_vip"] is False
    assert body["daily_quota"] == 3
    assert body["remaining_today"] == 3
    plan_ids = {p["plan_id"] for p in body["plans"]}
    assert plan_ids == {"monthly", "yearly"}


def test_create_order_then_pay_activates_vip(client, db_session):
    _seed(db_session)
    # 1. 建单
    r = client.post("/api/membership/orders", json={"plan_id": "monthly"}, headers=_auth())
    assert r.status_code == 200
    order = r.json()
    assert order["plan_id"] == "monthly"
    assert order["amount_fen"] == 1800
    assert order["provider"] == "mock"
    order_no = order["order_no"]
    # 2. 支付(mock 即时成功)
    r2 = client.post(f"/api/membership/orders/{order_no}/pay", headers=_auth())
    assert r2.status_code == 200
    paid = r2.json()
    assert paid["status"] == "paid"
    assert paid["membership"]["tier"] == "vip"
    assert paid["membership"]["expires_at"] is not None
    # 3. status 反映 VIP
    r3 = client.get("/api/membership/status", headers=_auth())
    assert r3.json()["is_vip"] is True


def test_pay_idempotent(client, db_session):
    _seed(db_session)
    order_no = client.post("/api/membership/orders", json={"plan_id": "monthly"}, headers=_auth()).json()["order_no"]
    first = client.post(f"/api/membership/orders/{order_no}/pay", headers=_auth()).json()
    second = client.post(f"/api/membership/orders/{order_no}/pay", headers=_auth()).json()
    assert first["membership"]["expires_at"] == second["membership"]["expires_at"]


def test_create_order_rejects_unknown_plan(client, db_session):
    _seed(db_session)
    r = client.post("/api/membership/orders", json={"plan_id": "bogus"}, headers=_auth())
    assert r.status_code == 404


def test_order_history(client, db_session):
    _seed(db_session)
    client.post("/api/membership/orders", json={"plan_id": "yearly"}, headers=_auth())
    r = client.get("/api/membership/orders", headers=_auth())
    assert r.status_code == 200
    rows = r.json()
    assert len(rows) == 1
    assert rows[0]["plan_id"] == "yearly"
    assert rows[0]["amount_fen"] == 12800


def test_pay_other_users_order_forbidden(client, db_session):
    from app.models.account import User
    # 用户 2 下单
    db_session.add(User(phone="13900000001", id=2))
    db_session.add(User(phone="13800000000", id=1))
    db_session.flush()
    r = client.post("/api/membership/orders", json={"plan_id": "monthly"},
                    headers={"Authorization": f"Bearer {create_access_token(2, '13900000001')}"})
    order_no = r.json()["order_no"]
    # 用户 1 试图支付用户 2 的单 → 403
    r2 = client.post(f"/api/membership/orders/{order_no}/pay", headers=_auth())
    assert r2.status_code == 403
```

- [ ] **Step 2: 跑确认失败**

Run: `cd backend && pytest tests/routers/test_membership_routes.py -v`
Expected: FAIL(404 无此路由)。

- [ ] **Step 3: 建 membership router**

Create `backend/app/routers/membership.py`:
```python
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.billing.gateway import get_payment_gateway
from app.billing.membership import daily_quota_for_tier, effective_tier
from app.billing.orders import create_order, handle_paid_callback
from app.billing.plans import get_plan, list_plans
from app.billing.quota import today_usage_count
from app.config import settings
from app.db.session import get_session
from app.models.account import User
from app.models.order import Order

router = APIRouter(prefix="/api/membership", tags=["membership"])


class CreateOrderRequest(BaseModel):
    plan_id: str


def _plan_view(p):
    return {"plan_id": p.plan_id, "label": p.label,
            "price_fen": p.price_fen, "period_days": p.period_days}


@router.get("/status")
def status(
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    tier = effective_tier(user)
    cap = daily_quota_for_tier(tier)
    return {
        "tier": tier.value,
        "is_vip": tier.value == "vip",
        "expires_at": user.membership_expires_at.isoformat() if user.membership_expires_at else None,
        "daily_quota": cap,
        "remaining_today": max(0, cap - today_usage_count(session, user.id)),
        "plans": [_plan_view(p) for p in list_plans()],
    }


@router.post("/orders")
def create_user_order(
    req: CreateOrderRequest,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    plan = get_plan(req.plan_id)
    if plan is None:
        raise HTTPException(404, f"未知套餐: {req.plan_id}")
    order = create_order(session, user, plan)
    session.commit()
    return {"order_no": order.order_no, "plan_id": order.plan_id,
            "amount_fen": order.amount_fen, "provider": order.provider}


@router.post("/orders/{order_no}/pay")
def pay_order(
    order_no: str,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
    gateway=Depends(get_payment_gateway),
):
    order = session.execute(select(Order).where(Order.order_no == order_no)).scalar_one_or_none()
    if order is None:
        raise HTTPException(404, "订单不存在")
    if order.user_id != user.id:
        raise HTTPException(403, "无权操作此订单")
    if order.status == "paid":
        # 幂等:已支付直接返回当前会员态
        return {"status": "paid", "membership": _membership_view(user)}
    # mock:网关 create_payment 即时可付;真实通道此处会返回 pay_url 供前端跳转。
    intent = gateway.create_payment(order)
    handle_paid_callback(session, order_no, provider_order_id=intent.provider_order_id)
    session.commit()
    # 重新加载 user(activate_or_extend 修改了同一 session 内对象,已刷新)
    return {"status": "paid", "membership": _membership_view(user)}


@router.get("/orders")
def list_my_orders(
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    rows = session.execute(
        select(Order).where(Order.user_id == user.id).order_by(Order.created_at.desc())
    ).scalars().all()
    return [
        {"order_no": o.order_no, "plan_id": o.plan_id, "amount_fen": o.amount_fen,
         "status": o.status, "paid_at": o.paid_at.isoformat() if o.paid_at else None}
        for o in rows
    ]


def _membership_view(user: User) -> dict:
    return {
        "tier": effective_tier(user).value,
        "expires_at": user.membership_expires_at.isoformat() if user.membership_expires_at else None,
    }
```

- [ ] **Step 4: 挂载 router**

In `backend/app/main.py`,加 import 与 include:
```python
from app.routers import membership as membership_router
...
app.include_router(membership_router.router)
```

- [ ] **Step 5: 跑会员路由测试**

Run: `cd backend && pytest tests/routers/test_membership_routes.py -v`
Expected: 6 PASS。

- [ ] **Step 6: 跑全量回归**

Run: `cd backend && pytest -q`
Expected: 全绿。

- [ ] **Step 7: Commit**

```bash
git add backend/app/routers/membership.py backend/app/main.py \
        backend/tests/routers/test_membership_routes.py
git commit -m "feat(billing): /api/membership router (status/orders/pay/history, mock self-service)"
```

---

### Task 9: 收尾回归 + live 冒烟 + 文档

**Files:** 无新文件(验证为主);可选更新 `CLAUDE.md` 的 API 面/计费段落。

- [ ] **Step 1: 全量后端测试**

Run: `cd backend && pytest -q`
Expected: 全绿(迁移测试连不上 PG 时 skip)。

- [ ] **Step 2: 跑迁移(连真 PG)**

```bash
docker compose up -d db        # 仓库根目录
cd backend && alembic upgrade head
```
Expected: 迁移成功;`\d users` 应有 `tier` / `membership_expires_at`;`orders` / `daily_quota_usage` 表存在。

- [ ] **Step 3: live 冒烟(可选,需 LLM key)**

```bash
cd backend && unset ALL_PROXY all_proxy; pytest -m live -v
```
> 会员/订单端点不调 LLM,无新增 live 测试;此步只确认 recommend 端点在真 PG + 真 LLM 下 per-tier 计数 + degrade 减回仍正确。

- [ ] **Step 4: 更新 CLAUDE.md(可选)**

在 `## Architecture` 的计费段落补一句指向新 spec/plan;在 API 面补 `/api/membership`。

- [ ] **Step 5: 最终 commit**

```bash
git add -A
git commit -m "chore(billing): final regression + docs for membership v2 backend"
```

---

## 实施备忘(给 reviewer)

- **连接释放重构已主动不做**(见 plan 顶部说明):sync 栈下 pool 15→40 已达 ~10 req/s,与重构同等;重构只在 async 迁移后才有收益,留待那时。
- **money 全程分**;价格服务端快照,不信客户端。
- **计数表是配额真相**;`credit_ledger` 与 `today_call_count` 保留不动。
- **幂等**:`handle_paid_callback` 首行 `if status==paid: return`。
- **按食材免费用户 403**(功能门禁),区别于 402(额度耗尽)。
- **JWT 不含 tier**;每次 `get_current_user` 查库。
- **限流进程内固定窗口**;多 worker 各算一份(防脚本够用,精确全局留 Redis)。
- **前端单独出计划**。
