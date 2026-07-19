# 会员订阅与付费(模拟支付)— 前端 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 给现有前端加上会员入口(`/membership` 页 + 第 4 个导航 tab + 桌面「升级会员」按钮)、mock 自助支付(月卡¥18/年卡¥128)、以及各 402/403 触点的升级引导;并把 `QuotaContext` 演进为 `MembershipContext`(读后端已就绪的 `/api/membership/status`)。

**Architecture:** 计费 v2 前端。`MembershipContext` 取代 `QuotaContext`(超集:保留 `remaining/setRemaining` 字段名 + 新增 `tier/isVip/expiresAt/plans`)。新增 `/membership` 页(复用 `ProfileHeader` hero + `SectionCard` 卡片词汇 + `<Button>`)、`PricingCard`、`PaySheet`(轻量 modal)。在今日/按食材的 quota-exhausted 态加升级 CTA;按食材免费用户点「找食谱」走 403 → `vip-gated` 态。视觉**严格沿用现有暖色设计系统**,不引入新设计语言。

**Tech Stack:** Next.js 16 App Router(`"use client"`)、Tailwind v4 CSS-first(oklch tokens)、`@base-ui/react` + shadcn 风格 `components/ui/`、lucide-react 图标、vitest(@testing-library/react,`globals:false`)。

**Spec:** `docs/superpowers/specs/2026-07-18-membership-payment-design.md` §10。后端已合并(`main` `bcb23dc`):`/api/membership/{status,orders,orders/{no}/pay,orders}` + tier 感知的 `/api/credits/remaining`。

## Global Constraints

- **严格沿用现有设计系统** —— Tailwind v4 tokens 在 `frontend/app/globals.css`(oklch):`--primary` 暖橙 `#F97316`、`--secondary` 健康绿 `#22C55E`、`--background` 暖白 `#FFFBF5`、`--foreground` 暖深 `#1C1917`、amber 表警告、`--radius:1rem`。**只用语义 class**(`bg-primary text-primary-foreground`、`bg-secondary`、`text-muted-foreground`、`ring-foreground/5`),禁止裸 hex。
- **复用既有组件词汇**:
  - 卡片 = `rounded-3xl bg-card px-5 py-5 shadow-[0_10px_40px_-18px_rgba(28,25,23,0.18)] ring-1 ring-foreground/5 sm:px-7 sm:py-6`(`components/profile/profile-edit.tsx` 的 `SectionCard`)。
  - hero = `rounded-3xl bg-gradient-to-br from-primary/14 via-primary/5 to-background ring-1 ring-primary/10` + 两个模糊 bloom 圆(`from-primary/15`、`bg-secondary/15`)+ `bg-primary/12 text-primary ring-1 ring-primary/15 rounded-2xl` 的图标 mark(`ProfileHeader`)。
  - 主 CTA 按钮 = `<Button variant="default" size="lg">`(`components/ui/button.tsx`,base-ui);裸 `<button>` 主样式 = `inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition-colors hover:bg-primary/90 active:translate-y-px`。
  - `cn` 来自 `@/lib/utils`。图标来自 `lucide-react`(Crown/Sparkles/Check/Clock/Loader2 等)。
- **使用前端 skills**:Task 4(`/membership` 页 + `PaySheet` + `PricingCard`)的实现者**必须**调用 `frontend-design` skill 保证产出设计级、与系统一致的 UI;Task 6 reviewer 用 `web-design-guidelines` 核一致性。
- **Next.js 16 有破坏性改动** —— 写前端代码前先读 `frontend/node_modules/next/dist/docs/` 相关指南(见 `frontend/AGENTS.md`)。App Router `"use client"`、`next/link` 的 `Link`、`next/navigation` 的 `useRouter`/`usePathname` 沿用现有用法。
- **中文 UI 文案**;代码标识符英文。money 从 API 拿 `amount_fen`(分),展示 `¥${amount_fen/100}`(¥18/¥128)。
- **mock 支付**:`POST /api/membership/orders` {plan_id} → `POST /api/membership/orders/{order_no}/pay`,即时成功 → 刷新 membership。
- **vitest 约定**:`globals:false` → 每个测试文件 `import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"`;RTL `render/screen/fireEvent/findByText/waitFor`(无 userEvent);mock `@/lib/api` 用 `vi.hoisted` + 内联 `ApiError` 类(页面里 `err instanceof ApiError`);mock `next/navigation` 的 `useRouter`;**无 MSW、无共享 render helper**,需 `ToastProvider` 时内联包。
- **后端契约**:`GET /api/membership/status` → `{tier:"free"|"vip", is_vip:boolean, expires_at:string|null, daily_quota:number, remaining_today:number, plans:[{plan_id,label,price_fen,period_days}]}`。`POST /orders` {plan_id} → `{order_no,plan_id,amount_fen,provider}`。`POST /orders/{no}/pay` → `{status:"paid", membership:{tier, expires_at}}`。`GET /orders` → `[{order_no,plan_id,amount_fen,status,paid_at}]`。
- 每个 task 结尾 commit;`npm test` + `npm run build` 必须保持绿。

## File Structure

**新增:**
- `frontend/lib/membership-context.tsx` — `MembershipProvider`/`useMembership`(取代 quota-context;读 `/api/membership/status`)
- `frontend/app/(app)/membership/page.tsx` — 会员页(免费定价 / VIP 状态 / 历史)
- `frontend/components/membership/pricing-card.tsx` — 单个套餐卡(月卡/年卡复用)
- `frontend/components/membership/pay-sheet.tsx` — mock 支付确认 modal
- 测试:`membership-context.test.tsx`、`app/(app)/membership/page.test.tsx`、`components/membership/{pricing-card,pay-sheet}.test.tsx`、`components/nav/quota-chip.test.tsx`(新增,覆盖升级 CTA)

**修改:**
- `frontend/lib/types.ts` — `User` 加 `tier`/`membership_expires_at`;新增 `MembershipStatus`/`Plan`/`Order`/`MembershipStatusResponse`
- `frontend/lib/api.ts` — 加 `getMembershipStatus`/`createMembershipOrder`/`payOrder`/`listMembershipOrders`;拓宽 `getRemaining` 返回类型
- `frontend/app/(app)/layout.tsx` — `<QuotaProvider>` → `<MembershipProvider>`
- `frontend/components/nav/destinations.tsx` — 加第 4 个 tab「会员」(Crown)
- `frontend/components/nav/top-header.tsx` — 免费用户右侧加「升级会员」按钮
- `frontend/components/nav/quota-chip.tsx` — 耗尽态加「升级解锁」链接;`useQuota`→`useMembership`
- `frontend/app/(app)/page.tsx`(今日)— `QuotaExhaustedState` 加主 CTA;`useQuota`→`useMembership`
- `frontend/app/(app)/by-ingredients/page.tsx` — `ResultState` 加 `vip-gated`;handleSubmit 加 403 分支 + `VipGatedState`;`useQuota`→`useMembership`

**删除:**
- `frontend/lib/quota-context.tsx` + `frontend/lib/quota-context.test.tsx`(被 membership-context 取代)

**测试需同步改 import:** `app/(app)/page.test.tsx`、`app/(app)/by-ingredients/page.test.tsx`、`app/(app)/layout.test.tsx` 里 `vi.mock("@/lib/quota-context")` → `vi.mock("@/lib/membership-context")`,`useQuota`→`useMembership`。

---

### Task 1: 类型 + API 客户端

**Files:**
- Modify: `frontend/lib/types.ts`
- Modify: `frontend/lib/api.ts`
- Test: `frontend/lib/api.test.ts`

**Interfaces:**
- Produces: `MembershipStatusResponse {tier,is_vip,expires_at,daily_quota,remaining_today,plans:Plan[]}`;`Plan {plan_id,label,price_fen,period_days}`;`Order {order_no,plan_id,amount_fen,status,paid_at}`;`User.tier/membership_expires_at`。`api.getMembershipStatus()`/`api.createMembershipOrder(plan_id)`/`api.payOrder(order_no)`/`api.listMembershipOrders()`。

- [ ] **Step 1: 写失败测试**

Append to `frontend/lib/api.test.ts`(若已有 `api` 的 mock 测试结构,沿用其 `vi.hoisted` + `vi.mock("@/lib/api")` 反过来——这里测的是 `api` 本身,所以 mock `globalThis.fetch`):
```ts
import { describe, expect, it, vi, beforeEach } from "vitest";
import { api, ApiError } from "./api";

describe("api membership", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ ok: true }), { status: 200 }),
      ),
    );
  });

  it("getMembershipStatus GETs /api/membership/status", async () => {
    await api.getMembershipStatus();
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/membership/status"),
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("createMembershipOrder POSTs plan_id", async () => {
    await api.createMembershipOrder("monthly");
    const [url, init] = (fetch as unknown as ReturnType<typeof vi.fn>).mock
      .lastCall;
    expect(url).toContain("/api/membership/orders");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ plan_id: "monthly" });
  });

  it("payOrder POSTs the pay path", async () => {
    await api.payOrder("BFR123");
    const [url, init] = (fetch as unknown as ReturnType<typeof vi.fn>).mock
      .lastCall;
    expect(url).toContain("/api/membership/orders/BFR123/pay");
    expect(init.method).toBe("POST");
  });

  it("listMembershipOrders GETs /api/membership/orders", async () => {
    await api.listMembershipOrders();
    const [url, init] = (fetch as unknown as ReturnType<typeof vi.fn>).mock
      .lastCall;
    expect(url).toContain("/api/membership/orders");
    expect(init.method).toBe("GET");
  });
});
```
> 先读现有 `api.test.ts` 确认它如何 mock fetch(可能用 `vi.stubGlobal` 或注入 transport);沿用其方式,不要引入新 mock 模式。

- [ ] **Step 2: 跑确认失败**

Run: `cd frontend && npx vitest run lib/api.test.ts`
Expected: FAIL(`api.getMembershipStatus is not a function`)。

- [ ] **Step 3: 加类型**

In `frontend/lib/types.ts`:
- 给 `User` 加两字段:
```ts
export interface User {
  id: number;
  phone: string;
  nickname: string | null;
  tier?: "free" | "vip";
  membership_expires_at?: string | null;
}
```
- 文件末尾追加:
```ts
export type MembershipTier = "free" | "vip";

export interface Plan {
  plan_id: string;        // "monthly" | "yearly"
  label: string;          // 月卡 / 年卡
  price_fen: number;      // 1800 / 12800
  period_days: number;    // 30 / 365
}

export interface MembershipStatusResponse {
  tier: MembershipTier;
  is_vip: boolean;
  expires_at: string | null;
  daily_quota: number;
  remaining_today: number;
  plans: Plan[];
}

export interface Order {
  order_no: string;
  plan_id: string;
  amount_fen: number;
  status: "pending" | "paid" | "cancelled" | "refunded";
  paid_at: string | null;
}

export interface PayResponse {
  status: string;
  membership: { tier: MembershipTier; expires_at: string | null };
}
```
- 把 `RecommendResponse.remaining_free_calls` 的注释更新为「tier-aware 别名(= remaining_today);0 → 下次 402」。

- [ ] **Step 4: 加 api 方法**

In `frontend/lib/api.ts`,import 区加 `MembershipStatusResponse`/`Order`/`PayResponse`/`Plan`;把 `getRemaining` 返回类型拓宽;在 `api` 对象里(Feedback 之后)加:
```ts
  // Membership (billing v2) — status reads tier-aware quota; pay is mock self-service.
  getMembershipStatus: () =>
    apiFetch<MembershipStatusResponse>("/api/membership/status"),
  createMembershipOrder: (plan_id: string) =>
    apiFetch<{ order_no: string; plan_id: string; amount_fen: number; provider: string }>(
      "/api/membership/orders",
      { method: "POST", body: JSON.stringify({ plan_id }) },
    ),
  payOrder: (order_no: string) =>
    apiFetch<PayResponse>(`/api/membership/orders/${order_no}/pay`, {
      method: "POST",
    }),
  listMembershipOrders: () =>
    apiFetch<Order[]>("/api/membership/orders"),
```
并把 `getRemaining` 的返回类型改为:
```ts
  getRemaining: () =>
    apiFetch<{
      remaining_today: number;
      remaining_free_calls: number;
      daily_quota: number;
      daily_free_calls: number;
    }>("/api/credits/remaining"),
```

- [ ] **Step 5: 跑测试确认通过**

Run: `cd frontend && npx vitest run lib/api.test.ts`
Expected: 新 4 测试 PASS,既有不破坏。

- [ ] **Step 6: 全量 + commit**

Run: `cd frontend && npm test`
Expected: 绿(`api.ts` 改动不影响其他;`getRemaining` 返回类型只增字段)。
```bash
git add frontend/lib/types.ts frontend/lib/api.ts frontend/lib/api.test.ts
git commit -m "feat(membership): frontend types + api client (status/orders/pay/history)"
```

---

### Task 2: MembershipContext(取代 QuotaContext)+ 迁移消费方

**Files:**
- Create: `frontend/lib/membership-context.tsx`
- Modify: `frontend/app/(app)/layout.tsx`
- Modify: `frontend/components/nav/quota-chip.tsx`
- Modify: `frontend/app/(app)/page.tsx`
- Modify: `frontend/app/(app)/by-ingredients/page.tsx`
- Delete: `frontend/lib/quota-context.tsx`、`frontend/lib/quota-context.test.tsx`
- Create test: `frontend/lib/membership-context.test.tsx`
- Modify tests: `frontend/app/(app)/page.test.tsx`、`frontend/app/(app)/by-ingredients/page.test.tsx`、`frontend/app/(app)/layout.test.tsx`

**Interfaces:**
- Produces: `useMembership()` → `{tier, isVip, expiresAt, dailyQuota, remaining, loading, plans, setRemaining, refresh}`。**字段名 `remaining`/`daily`/`loading`/`setRemaining`/`refresh` 与原 `useQuota` 一致**(消费方只改 import + hook 名)。

- [ ] **Step 1: 写失败测试(context)**

Create `frontend/lib/membership-context.test.tsx`(照 `quota-context.test.tsx` 的 hoist + Consumer + renderWithProvider 模式):
```ts
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";

const { authState, getStatusMock } = vi.hoisted(() => ({
  authState: { token: "valid-token" as string | null },
  getStatusMock: vi.fn(),
}));

vi.mock("@/lib/api", () => ({ api: { getMembershipStatus: getStatusMock } }));
vi.mock("@/lib/auth", () => ({
  useAuth: () => ({
    token: authState.token,
    isLoading: false,
    user: null,
    login: vi.fn(),
    logout: vi.fn(),
  }),
}));

import { MembershipProvider, useMembership } from "./membership-context";

const STATUS = {
  tier: "free",
  is_vip: false,
  expires_at: null,
  daily_quota: 3,
  remaining_today: 3,
  plans: [
    { plan_id: "monthly", label: "月卡", price_fen: 1800, period_days: 30 },
    { plan_id: "yearly", label: "年卡", price_fen: 12800, period_days: 365 },
  ],
};

function Consumer() {
  const { remaining, tier, isVip, plans, setRemaining } = useMembership();
  return (
    <div>
      <span data-testid="remaining">{remaining ?? "null"}</span>
      <span data-testid="tier">{tier}</span>
      <span data-testid="isVip">{String(isVip)}</span>
      <span data-testid="plans">{plans.length}</span>
      <button type="button" onClick={() => setRemaining(0)}>zero</button>
    </div>
  );
}

function renderWithProvider() {
  return render(
    <MembershipProvider>
      <Consumer />
    </MembershipProvider>,
  );
}

beforeEach(() => {
  getStatusMock.mockReset();
  authState.token = "valid-token";
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it("loads tier-aware status on mount", async () => {
  getStatusMock.mockResolvedValue(STATUS);
  renderWithProvider();
  await waitFor(() => expect(screen.getByTestId("tier").textContent).toBe("free"));
  expect(screen.getByTestId("remaining").textContent).toBe("3");
  expect(screen.getByTestId("plans").textContent).toBe("2");
});

it("setRemaining syncs optimistically", async () => {
  getStatusMock.mockResolvedValue(STATUS);
  renderWithProvider();
  await waitFor(() => expect(screen.getByTestId("remaining").textContent).toBe("3"));
  act(() => screen.getByText("zero").click());
  expect(screen.getByTestId("remaining").textContent).toBe("0");
});

it("reflects VIP status", async () => {
  getStatusMock.mockResolvedValue({ ...STATUS, tier: "vip", is_vip: true, daily_quota: 50, remaining_today: 50 });
  renderWithProvider();
  await waitFor(() => expect(screen.getByTestId("isVip").textContent).toBe("true"));
  expect(screen.getByTestId("remaining").textContent).toBe("50");
});
```

- [ ] **Step 2: 跑确认失败**

Run: `cd frontend && npx vitest run lib/membership-context.test.tsx`
Expected: FAIL(import 不存在)。

- [ ] **Step 3: 建 MembershipContext**

Create `frontend/lib/membership-context.tsx`(以 `quota-context.tsx` 为蓝本,改读 `/api/membership/status`,扩字段;保留 `remaining`/`setRemaining`/`loading`/`refresh` 语义):
```tsx
"use client";

import {
  createContext, useCallback, useContext, useEffect, useRef, useState,
  type ReactNode,
} from "react";

import { api } from "./api";
import { useAuth } from "./auth";
import type { MembershipStatusResponse, Plan, MembershipTier } from "./types";

/**
 * Membership context (billing v2). Evolves the old QuotaContext into the
 * single source of truth for both quota (remaining/daily) AND membership
 * (tier/isVip/expiresAt/plans). Reads `GET /api/membership/status` once on
 * mount (token-gated, in-flight-deduped, re-armed on token change) — same
 * shape as the old QuotaProvider so consumers keep `remaining/setRemaining`.
 */
export interface MembershipState {
  tier: MembershipTier;
  isVip: boolean;
  expiresAt: string | null;
  dailyQuota: number;
  plans: Plan[];
  /** Remaining calls today (null until first fetch resolves). */
  remaining: number | null;
  loading: boolean;
  /** Sync primitive: set remaining after a metered call (or 0 on a 402). */
  setRemaining: (n: number) => void;
  /** Explicit re-pull of /api/membership/status. */
  refresh: () => Promise<void>;
}

const EMPTY: Omit<MembershipState, "setRemaining" | "refresh"> = {
  tier: "free", isVip: false, expiresAt: null, dailyQuota: 3,
  plans: [], remaining: null, loading: true,
};

const MembershipContext = createContext<MembershipState | null>(null);

export function MembershipProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const [state, setState] = useState<Omit<MembershipState, "setRemaining" | "refresh">>(EMPTY);
  const inflightRef = useRef<Promise<void> | null>(null);
  const prevTokenRef = useRef<string | null>(token);

  if (prevTokenRef.current !== token) {
    prevTokenRef.current = token;
    setState((s) => ({ ...s, remaining: null, loading: !!token }));
  }

  const load = useCallback(async (): Promise<void> => {
    if (!token) {
      setState({ ...EMPTY, loading: false });
      return;
    }
    if (inflightRef.current) return inflightRef.current;
    const p = (async () => {
      setState((s) => ({ ...s, loading: true }));
      try {
        const res: MembershipStatusResponse = await api.getMembershipStatus();
        setState({
          tier: res.tier,
          isVip: res.is_vip,
          expiresAt: res.expires_at,
          dailyQuota: res.daily_quota,
          plans: res.plans,
          remaining: res.remaining_today,
          loading: false,
        });
      } catch {
        // Decorative — never block. Leave remaining null (skeleton).
        setState((s) => ({ ...s, loading: false }));
      }
    })();
    inflightRef.current = p;
    void p.finally(() => { inflightRef.current = null; });
    return p;
  }, [token]);

  useEffect(() => { void load(); }, [load]);

  const setRemaining = useCallback((n: number) => {
    setState((s) => ({ ...s, remaining: n }));
  }, []);

  return (
    <MembershipContext.Provider value={{ ...state, setRemaining, refresh: load }}>
      {children}
    </MembershipContext.Provider>
  );
}

export function useMembership(): MembershipState {
  const ctx = useContext(MembershipContext);
  if (!ctx) throw new Error("useMembership must be used within <MembershipProvider>");
  return ctx;
}
```

- [ ] **Step 4: 跑 context 测试**

Run: `cd frontend && npx vitest run lib/membership-context.test.tsx`
Expected: 3 PASS。

- [ ] **Step 5: layout 换 provider**

`frontend/app/(app)/layout.tsx`:import `MembershipProvider` from `@/lib/membership-context` 替换 `QuotaProvider`;`<QuotaProvider>...</QuotaProvider>` → `<MembershipProvider>...</MembershipProvider>`。删除 `quota-context` import。

- [ ] **Step 6: 迁移消费方(useQuota → useMembership)**

逐文件改 import + hook 名(字段名不变,所以函数体基本不动):
- `frontend/components/nav/quota-chip.tsx`:`import { useMembership } from "@/lib/membership-context"`;`const { remaining, loading } = useQuota()` → `useMembership()`。
- `frontend/app/(app)/page.tsx`(今日):同上(它用 `useQuota().setRemaining`)。
- `frontend/app/(app)/by-ingredients/page.tsx`:同上。
- 删除 `frontend/lib/quota-context.tsx`。

- [ ] **Step 7: 迁移测试 mock**

在 `app/(app)/page.test.tsx`、`app/(app)/by-ingredients/page.test.tsx`、`app/(app)/layout.test.tsx` 里:
- `vi.mock("@/lib/quota-context", () => ({ useQuota: () => ({...}) }))` → `vi.mock("@/lib/membership-context", () => ({ useMembership: () => ({ tier:"free", isVip:false, expiresAt:null, dailyQuota:3, plans:[], remaining:3, loading:false, setRemaining: vi.fn(), refresh: vi.fn() }) }))`。
- 删除 `frontend/lib/quota-context.test.tsx`。
- 若 `layout.test.tsx` 断言 `QuotaProvider` 在 DOM,改不断言或改为不依赖。

- [ ] **Step 8: 全量 + commit**

Run: `cd frontend && npm test`
Expected: 全绿(消费方字段名未变,仅 import/hook 名变)。
```bash
git add frontend/lib/membership-context.tsx frontend/lib/membership-context.test.tsx \
        frontend/app/(app)/layout.tsx frontend/components/nav/quota-chip.tsx \
        frontend/app/(app)/page.tsx frontend/app/(app)/by-ingredients/page.tsx \
        frontend/app/(app)/page.test.tsx frontend/app/(app)/by-ingredients/page.test.tsx \
        frontend/app/(app)/layout.test.tsx
git rm frontend/lib/quota-context.tsx frontend/lib/quota-context.test.tsx
git commit -m "refactor(membership): evolve QuotaContext -> MembershipContext (tier-aware single source)"
```

---

### Task 3: 导航入口(第 4 个 tab + 桌面「升级会员」按钮)

**Files:**
- Modify: `frontend/components/nav/destinations.tsx`
- Modify: `frontend/components/nav/top-header.tsx`
- Create test: `frontend/components/nav/top-header.test.tsx`

**Interfaces:**
- Consumes: `useMembership().isVip`(决定桌面是否显示升级按钮)。

- [ ] **Step 1: 写失败测试(top-header 升级按钮)**

Create `frontend/components/nav/top-header.test.tsx`:
```tsx
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const membershipMock = vi.hoisted(() => ({ isVip: false }));

vi.mock("@/lib/membership-context", () => ({
  useMembership: () => ({ isVip: membershipMock.isVip, loading: false, remaining: 3 }),
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

import { TopHeader } from "./top-header";

beforeEach(() => { membershipMock.isVip = false; });
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("TopHeader membership entry", () => {
  it("shows 升级会员 for a free user", () => {
    render(<TopHeader />);
    expect(screen.getByRole("link", { name: /升级会员/ })).toHaveAttribute("href", "/membership");
  });

  it("hides the upgrade button when already VIP", () => {
    membershipMock.isVip = true;
    render(<TopHeader />);
    expect(screen.queryByRole("link", { name: /升级会员/ })).toBeNull();
  });
});
```

- [ ] **Step 2: 跑确认失败**

Run: `cd frontend && npx vitest run components/nav/top-header.test.tsx`
Expected: FAIL(无升级按钮)。

- [ ] **Step 3: destinations 加第 4 个 tab**

`frontend/components/nav/destinations.tsx`:
- import 加 `Crown`:`import { Baby, Crown, Search, Soup, type LucideIcon } from "lucide-react";`
- `NAV_DESTINATIONS` 末尾追加(在 `as const` 前):
```ts
  {
    href: "/membership",
    label: "会员",
    shortLabel: "会员",
    icon: Crown,
    enabled: true,
  },
```
> bottom-nav.tsx 由 `NAV_DESTINATIONS.map` 自动渲染第 4 个 tab(`max-w-md` 容得下),无需改。

- [ ] **Step 4: top-header 加升级按钮**

`frontend/components/nav/top-header.tsx`:
- import `useMembership` from `@/lib/membership-context`、`Link` 已在(line 3)。
- 组件内取 `const { isVip } = useMembership();`
- 在右侧 cluster 的 `<QuotaChip />` 之后、`<nav>` 之前插入(仅免费用户显示):
```tsx
          {!isVip && (
            <Link
              href="/membership"
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition-colors hover:bg-primary/90 active:translate-y-px"
            >
              <Crown className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
              升级会员
            </Link>
          )}
```
- import `Crown` from `lucide-react`(若尚未)。

- [ ] **Step 5: 跑测试 + 全量**

Run: `cd frontend && npx vitest run components/nav/top-header.test.tsx && npm test`
Expected: 新测试 PASS;全量绿。

- [ ] **Step 6: build 确认 + commit**

Run: `cd frontend && npm run build`
Expected: build clean。
```bash
git add frontend/components/nav/destinations.tsx frontend/components/nav/top-header.tsx \
        frontend/components/nav/top-header.test.tsx
git commit -m "feat(membership): nav entry — 4th 会员 tab + desktop 升级会员 button for free users"
```

---

### Task 4: `/membership` 页 + PricingCard + PaySheet

> **REQUIRED: implementer invokes the `frontend-design` skill** to ensure the page is production-grade and visually consistent with the existing system (warm hero + SectionCard vocabulary + Button). The code below is a correct, design-consistent baseline; the skill polishes spacing/hierarchy/affordances.

**Files:**
- Create: `frontend/app/(app)/membership/page.tsx`
- Create: `frontend/components/membership/pricing-card.tsx`
- Create: `frontend/components/membership/pay-sheet.tsx`
- Test: `frontend/app/(app)/membership/page.test.tsx`

**Interfaces:**
- Consumes: `useMembership()`(tier/isVip/expiresAt/plans/refresh)、`useToast()`、`api.createMembershipOrder/payOrder/listMembershipOrders`。
- `PricingCard({plan, highlight, onOpen})`、`PaySheet({plan, onClose, onPaid})`。

- [ ] **Step 1: 写失败测试(页 free/vip + 支付流)**

Create `frontend/app/(app)/membership/page.test.tsx`:
```tsx
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactElement } from "react";

import { ToastProvider } from "@/lib/toast";

const { membershipMock, createOrderMock, payOrderMock, listOrdersMock } = vi.hoisted(() => ({
  membershipMock: { isVip: false, refresh: vi.fn(), plans: [
    { plan_id: "monthly", label: "月卡", price_fen: 1800, period_days: 30 },
    { plan_id: "yearly", label: "年卡", price_fen: 12800, period_days: 365 },
  ]},
  createOrderMock: vi.fn(),
  payOrderMock: vi.fn(),
  listOrdersMock: vi.fn(),
}));

vi.mock("@/lib/membership-context", () => ({
  useMembership: () => ({
    tier: membershipMock.isVip ? "vip" : "free",
    isVip: membershipMock.isVip,
    expiresAt: null,
    dailyQuota: membershipMock.isVip ? 50 : 3,
    plans: membershipMock.plans,
    remaining: membershipMock.isVip ? 50 : 3,
    loading: false,
    setRemaining: vi.fn(),
    refresh: membershipMock.refresh,
  }),
}));
vi.mock("@/lib/api", () => ({
  api: {
    createMembershipOrder: createOrderMock,
    payOrder: payOrderMock,
    listMembershipOrders: listOrdersMock,
  },
}));

import MembershipPage from "./page";

function renderPage(node: ReactElement = <MembershipPage />) {
  return render(<ToastProvider>{node}</ToastProvider>);
}

beforeEach(() => {
  membershipMock.isVip = false;
  createOrderMock.mockReset();
  payOrderMock.mockReset();
  listOrdersMock.mockReset();
  listOrdersMock.mockResolvedValue([]);
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("membership page", () => {
  it("free user sees both plans + 开通 buttons", async () => {
    renderPage();
    expect(await screen.findByText("月卡")).toBeTruthy();
    expect(screen.getByText("年卡")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /开通/ }).length).toBeGreaterThanOrEqual(2);
  });

  it("opening a plan then confirming pays + refreshes", async () => {
    createOrderMock.mockResolvedValue({ order_no: "BFR1", plan_id: "monthly", amount_fen: 1800, provider: "mock" });
    payOrderMock.mockResolvedValue({ status: "paid", membership: { tier: "vip", expires_at: "2026-08-18T00:00:00Z" } });

    renderPage();
    const openBtns = await screen.findAllByRole("button", { name: /开通月卡/ });
    fireEvent.click(openBtns[0]);
    expect(await screen.findByText(/确认支付/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /确认支付 ¥18/ }));
    await waitFor(() => expect(createOrderMock).toHaveBeenCalledWith("monthly"));
    await waitFor(() => expect(payOrderMock).toHaveBeenCalledWith("BFR1"));
    await waitFor(() => expect(membershipMock.refresh).toHaveBeenCalled());
  });

  it("VIP user sees status + 续费, no 开通", async () => {
    membershipMock.isVip = true;
    renderPage();
    expect(await screen.findByText(/会员有效期/)).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /续费/ }).length).toBeGreaterThanOrEqual(1);
  });
});
```

- [ ] **Step 2: 跑确认失败**

Run: `cd frontend && npx vitest run app/\(app\)/membership/page.test.tsx`
Expected: FAIL(页面不存在)。

- [ ] **Step 3: 建 PricingCard**

Create `frontend/components/membership/pricing-card.tsx`:
```tsx
"use client";

import { Check } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { Plan } from "@/lib/types";

const BENEFITS: Record<string, string[]> = {
  monthly: ["每日 50 次推荐额度", "解锁「按食材搭配」", "更高品质 AI 搭配"],
  yearly: ["每日 50 次推荐额度", "解锁「按食材搭配」", "更高品质 AI 搭配", "年卡更划算(约 7 折)"],
};

export function PricingCard({
  plan,
  highlight,
  ctaLabel,
  onOpen,
}: {
  plan: Plan;
  highlight?: boolean;
  ctaLabel: string;
  onOpen: () => void;
}) {
  const benefits = BENEFITS[plan.plan_id] ?? BENEFITS.monthly;
  return (
    <section
      className={cn(
        "relative flex flex-col gap-4 rounded-3xl bg-card px-5 py-6 shadow-[0_10px_40px_-18px_rgba(28,25,23,0.18)] ring-1 ring-foreground/5 sm:px-6",
        highlight && "ring-2 ring-primary/40",
      )}
    >
      {highlight && (
        <span className="absolute -top-2.5 left-5 inline-flex items-center rounded-full bg-primary px-2.5 py-0.5 text-[0.65rem] font-semibold text-primary-foreground">
          推荐
        </span>
      )}
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-bold tracking-tight text-foreground">{plan.label}</h3>
        <p className="text-sm text-muted-foreground">{plan.period_days} 天</p>
      </div>
      <p className="flex items-baseline gap-1">
        <span className="text-3xl font-bold tabular-nums text-foreground">
          ¥{plan.price_fen / 100}
        </span>
      </p>
      <ul className="flex flex-col gap-2">
        {benefits.map((b) => (
          <li key={b} className="flex items-start gap-2 text-sm text-foreground/80">
            <Check className="mt-0.5 size-4 shrink-0 text-secondary" strokeWidth={2.4} aria-hidden="true" />
            {b}
          </li>
        ))}
      </ul>
      <Button variant="default" size="lg" className="mt-1 w-full" onClick={onOpen}>
        {ctaLabel}
      </Button>
    </section>
  );
}
```

- [ ] **Step 4: 建 PaySheet(modal)**

Create `frontend/components/membership/pay-sheet.tsx`:
```tsx
"use client";

import { useEffect, useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";

import { api } from "@/lib/api";
import { useToast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import type { Plan } from "@/lib/types";

export function PaySheet({
  plan,
  onClose,
  onPaid,
}: {
  plan: Plan;
  onClose: () => void;
  onPaid: () => void;
}) {
  const { toast } = useToast();
  const [paying, setPaying] = useState(false);

  // 关 Esc + 锁背景滚动(modal 基本卫生)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function confirm() {
    setPaying(true);
    try {
      const order = await api.createMembershipOrder(plan.plan_id);
      const res = await api.payOrder(order.order_no);
      if (res.status === "paid") {
        toast("已开通会员,权益已生效", "success");
        onPaid();
        onClose();
      }
    } catch {
      toast("支付失败,请重试", "error");
    } finally {
      setPaying(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/30 px-4 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm sm:items-center sm:pb-0"
      role="dialog"
      aria-modal="true"
      aria-label={`确认支付 ${plan.label}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-3xl bg-card p-6 shadow-[0_20px_60px_-20px_rgba(28,25,23,0.4)] ring-1 ring-foreground/10"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-bold tracking-tight text-foreground">确认开通</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {plan.label} · {plan.period_days} 天
        </p>
        <p className="mt-4 text-4xl font-bold tabular-nums text-foreground">
          ¥{plan.price_fen / 100}
          <span className="ml-1.5 text-sm font-normal text-muted-foreground">模拟支付</span>
        </p>
        <div className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="size-3.5 text-secondary" strokeWidth={2.2} aria-hidden="true" />
          演示环境,不会产生真实扣费
        </div>
        <div className="mt-6 flex flex-col gap-2">
          <Button variant="default" size="lg" className="w-full" disabled={paying} onClick={confirm}>
            {paying ? (
              <Loader2 className="size-4 animate-spin" strokeWidth={2.4} aria-hidden="true" />
            ) : null}
            {paying ? "处理中…" : `确认支付 ¥${plan.price_fen / 100}`}
          </Button>
          <Button variant="ghost" size="lg" className="w-full" disabled={paying} onClick={onClose}>
            取消
          </Button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 5: 建 /membership 页**

Create `frontend/app/(app)/membership/page.tsx`:
```tsx
"use client";

import { useEffect, useState } from "react";
import { Crown, Loader2, Receipt } from "lucide-react";

import { api } from "@/lib/api";
import { useMembership } from "@/lib/membership-context";
import type { Order, Plan } from "@/lib/types";
import { PricingCard } from "@/components/membership/pricing-card";
import { PaySheet } from "@/components/membership/pay-sheet";

function daysLeft(expiresAt: string | null): number | null {
  if (!expiresAt) return null;
  const ms = new Date(expiresAt).getTime() - Date.now();
  return ms > 0 ? Math.ceil(ms / 86_400_000) : 0;
}

function expireLabel(expiresAt: string | null): string {
  if (!expiresAt) return "—";
  return new Date(expiresAt).toLocaleDateString("zh-CN", { year: "numeric", month: "long", day: "numeric" });
}

export default function MembershipPage() {
  const { isVip, expiresAt, plans, refresh } = useMembership();
  const [paying, setPaying] = useState<Plan | null>(null);
  const [history, setHistory] = useState<Order[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.listMembershipOrders()
      .then((rows) => { if (!cancelled) setHistory(rows); })
      .catch(() => { if (!cancelled) setHistory([]); });
    return () => { cancelled = true; };
  }, [isVip]);

  const yearly = plans.find((p) => p.plan_id === "yearly");
  const left = daysLeft(expiresAt);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 sm:gap-6">
      {/* hero — mirrors ProfileHeader vocabulary */}
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary/14 via-primary/5 to-background px-5 py-6 ring-1 ring-primary/10 sm:px-7 sm:py-7">
        <div aria-hidden="true" className="pointer-events-none absolute -top-8 -right-6 size-36 rounded-full bg-primary/15 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-10 -left-10 size-32 rounded-full bg-secondary/15 blur-3xl" />
        <div className="relative flex items-center gap-3.5">
          <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-primary/12 text-primary ring-1 ring-primary/15">
            <Crown className="size-5" strokeWidth={2.2} aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-0.5">
            <h1 className="text-lg leading-tight font-bold tracking-tight text-foreground sm:text-xl">会员中心</h1>
            <p className="text-xs text-muted-foreground sm:text-sm">
              {isVip ? `会员有效期至 ${expireLabel(expiresAt)}` : "升级会员,解锁更多权益"}
            </p>
          </div>
        </div>
      </header>

      {isVip ? (
        <section className="rounded-3xl bg-card px-5 py-5 shadow-[0_10px_40px_-18px_rgba(28,25,23,0.18)] ring-1 ring-foreground/5 sm:px-7 sm:py-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">剩余会员天数</p>
              <p className="text-2xl font-bold tabular-nums text-foreground">{left ?? "—"} 天</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-secondary/10 px-2.5 py-1 text-xs font-medium text-secondary ring-1 ring-secondary/20">
              <Crown className="size-3" strokeWidth={2.4} aria-hidden="true" /> 已开通
            </span>
          </div>
        </section>
      ) : null}

      {/* pricing */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {plans.map((p) => (
          <PricingCard
            key={p.plan_id}
            plan={p}
            highlight={p.plan_id === "yearly"}
            ctaLabel={isVip ? `续费${p.label}` : `开通${p.label}`}
            onOpen={() => setPaying(p)}
          />
        ))}
      </div>

      {/* order history */}
      <section className="rounded-3xl bg-card px-5 py-5 shadow-[0_10px_40px_-18px_rgba(28,25,23,0.18)] ring-1 ring-foreground/5 sm:px-7 sm:py-6">
        <div className="mb-3 flex items-center gap-2">
          <Receipt className="size-4 text-muted-foreground" strokeWidth={2.2} aria-hidden="true" />
          <h2 className="text-sm font-semibold text-foreground">我的订单</h2>
        </div>
        {history === null ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> 加载中…</div>
        ) : history.length === 0 ? (
          <p className="text-sm text-muted-foreground">暂无订单</p>
        ) : (
          <ul className="flex flex-col divide-y divide-foreground/5">
            {history.map((o) => (
              <li key={o.order_no} className="flex items-center justify-between py-2.5 text-sm">
                <span className="font-medium text-foreground">{o.plan_id === "yearly" ? "年卡" : "月卡"}</span>
                <span className="text-muted-foreground">¥{o.amount_fen / 100} · {o.status === "paid" ? "已支付" : o.status}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {paying && (
        <PaySheet plan={paying} onClose={() => setPaying(null)} onPaid={() => { void refresh(); }} />
      )}
    </div>
  );
}
```

- [ ] **Step 6: 跑页面测试**

Run: `cd frontend && npx vitest run app/\(app\)/membership/page.test.tsx`
Expected: 3 PASS。

- [ ] **Step 7: 全量 + build + commit**

Run: `cd frontend && npm test && npm run build`
Expected: 全绿 + build clean。
```bash
git add frontend/app/\(app\)/membership frontend/components/membership \
        frontend/app/\(app\)/membership/page.test.tsx
git commit -m "feat(membership): /membership page (pricing + VIP status + history) + mock PaySheet"
```

---

### Task 5: 各 402/403 触点的升级 CTA + 按食材门禁

**Files:**
- Modify: `frontend/components/nav/quota-chip.tsx`
- Modify: `frontend/app/(app)/page.tsx`(QuotaExhaustedState 加 CTA)
- Modify: `frontend/app/(app)/by-ingredients/page.tsx`(ResultState 加 vip-gated + handleSubmit 403 + VipGatedState)
- Create test: `frontend/components/nav/quota-chip.test.tsx`

**Interfaces:**
- Consumes: `useMembership().remaining/isVip`、`Link` to `/membership`、`err.status === 403`(by-ingredients)。

- [ ] **Step 1: 写失败测试(quota-chip 升级链接)**

Create `frontend/components/nav/quota-chip.test.tsx`:
```tsx
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const quotaMock = vi.hoisted(() => ({ remaining: 0, loading: false }));

vi.mock("@/lib/membership-context", () => ({
  useMembership: () => ({ remaining: quotaMock.remaining, loading: quotaMock.loading, isVip: false }),
}));

import { QuotaChip } from "./quota-chip";

beforeEach(() => { quotaMock.remaining = 0; quotaMock.loading = false; });
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("QuotaChip upgrade CTA", () => {
  it("shows 升级解锁 link when exhausted", () => {
    quotaMock.remaining = 0;
    render(<QuotaChip />);
    expect(screen.getByRole("link", { name: /升级解锁/ })).toHaveAttribute("href", "/membership");
  });

  it("no upgrade link when remaining > 0", () => {
    quotaMock.remaining = 3;
    render(<QuotaChip />);
    expect(screen.queryByRole("link", { name: /升级解锁/ })).toBeNull();
  });
});
```

- [ ] **Step 2: 跑确认失败**

Run: `cd frontend && npx vitest run components/nav/quota-chip.test.tsx`
Expected: FAIL(无升级链接)。

- [ ] **Step 3: QuotaChip 耗尽态加升级链接**

`frontend/components/nav/quota-chip.tsx`:
- import `Link` from `next/link`。
- 在 `exhausted` 分支的 `<span>` 之后追加一个升级链接(仅耗尽时):
```tsx
      {exhausted && (
        <Link
          href="/membership"
          className="ml-1 text-xs font-semibold text-primary hover:underline"
        >
          升级解锁
        </Link>
      )}
```
> 调整外层容器为 `inline-flex items-center gap-1` 以容纳链接(原 span 已是 inline-flex;把链接放进同一 span 内即可)。

- [ ] **Step 4: 今日页 QuotaExhaustedState 加主 CTA**

`frontend/app/(app)/page.tsx` 的 `QuotaExhaustedState`(≈461–481)——在 message `<p>` 之后、闭合 `</div>` 之前加:
```tsx
        <Link
          href="/membership"
          className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition-colors hover:bg-primary/90 active:translate-y-px"
        >
          开通会员,解除限制
        </Link>
```
> `Link` 已在该文件 import(line 4)。

- [ ] **Step 5: 按食材页 403 门禁**

`frontend/app/(app)/by-ingredients/page.tsx`:
- `ResultState` union 加一项:`| { kind: "vip-gated" }`(在 `quota-exhausted` 之后)。
- `handleSubmit` 的 catch 里,在 402 分支之前加 403 分支:
```tsx
      if (err instanceof ApiError && err.status === 403) {
        setResult({ kind: "vip-gated" });
      } else if (err instanceof ApiError && err.status === 402) {
```
- import `Link` from `next/link`(该文件当前没有)。
- 在 `ResultArea` dispatcher 里 `quota-exhausted` 之前加:
```tsx
  if (state.kind === "vip-gated") return <VipGatedState />;
```
- 新增 `VipGatedState` 组件(放在 `QuotaExhaustedState` 旁,复用其卡片样式 + amber/primary):
```tsx
function VipGatedState() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-3xl bg-card px-6 py-12 text-center shadow-[0_10px_40px_-18px_rgba(28,25,23,0.18)] ring-1 ring-foreground/5">
      <span className="inline-flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Sparkles className="size-6" strokeWidth={2.2} aria-hidden="true" />
      </span>
      <div className="flex flex-col gap-1">
        <p className="text-base font-semibold text-foreground">会员专享功能</p>
        <p className="max-w-sm text-sm text-muted-foreground">「按食材搭配」为会员功能,开通会员即可使用</p>
      </div>
      <Link
        href="/membership"
        className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition-colors hover:bg-primary/90 active:translate-y-px"
      >
        开通会员
      </Link>
    </div>
  );
}
```
> `Sparkles` 已在该文件 import。`Clock` 也已 import(QuotaExhaustedState 用)。

- [ ] **Step 6: 更新现有按食材页测试(若 vip-gated 影响断言)**

`frontend/app/(app)/by-ingredients/page.test.tsx`:若现有测试对免费用户点「找食谱」断言 402/quota-exhausted,需注意:免费用户现在会先命中 403(后端门禁)。若 mock 的 `byIngredients` 对免费用户 reject 403,断言应改为 vip-gated;若测试 mock 成功返回(绕过门禁),则不影响。读该测试,按实际 mock 行为对齐断言(不改生产行为)。

- [ ] **Step 7: 全量 + build + commit**

Run: `cd frontend && npm test && npm run build`
Expected: 全绿 + build clean。
```bash
git add frontend/components/nav/quota-chip.tsx frontend/components/nav/quota-chip.test.tsx \
        frontend/app/\(app\)/page.tsx frontend/app/\(app\)/by-ingredients/page.tsx \
        frontend/app/\(app\)/by-ingredients/page.test.tsx
git commit -m "feat(membership): upgrade CTAs at quota-exhausted + by-ingredients 403 VIP gate"
```

---

### Task 6: 收尾(build + 设计一致性核验)

**Files:** 无新文件(验证为主)。

- [ ] **Step 1: 全量测试**

Run: `cd frontend && npm test`
Expected: 全绿。

- [ ] **Step 2: 生产 build**

Run: `cd frontend && npm run build`
Expected: clean(无类型错误、无 lint 阻断)。

- [ ] **Step 3: 用 web-design-guidelines 核一致性(REQUIRED)**

调用 `web-design-guidelines` skill,聚焦:`/membership` 页 + PaySheet + 各 CTA 是否与现有暖色系统一致(token 用法、卡片词汇、按钮、间距层级、移动+桌面响应、可达性:modal 焦点/Esc、对比度、tap 目标 ≥44px)。记录任何偏离并修。

- [ ] **Step 4: 可选 live 验证**

`cd frontend && npm run dev` + `cd backend && uvicorn app.main:app --reload`(docker db up)。登录 → `/membership` → 开通月卡(mock)→ 看额度升到 50、按食材解锁、桌面升级按钮消失、QuotaChip 耗尽态出现升级链接。

- [ ] **Step 5: final commit(若有改动)**

```bash
git add -A
git commit -m "chore(membership): final design-consistency pass + build green"
```

---

## 实施备忘(给 reviewer)

- **设计一致性是硬约束**:所有新 UI 必须用语义 token(`bg-primary` 等)+ 既有卡片/hero/Button 词汇;Task 4 用 `frontend-design`,Task 6 用 `web-design-guidelines`。
- **MembershipContext 是唯一源**:取代 QuotaContext;字段名 `remaining/setRemaining/loading` 保持不变以最小化消费方改动。
- **按食材免费用户 = 403**(后端),前端 `vip-gated` 态 + CTA;区别于 402(quota 耗尽)。
- **mock 支付**:`createMembershipOrder` → `payOrder` → `refresh()`;PaySheet 有 Esc/背景点击关闭 + 锁背景滚动。
- **money** 始终 `price_fen/100` 展示为 ¥N;不从客户端传价。
- **Next.js 16**:写代码前读 `node_modules/next/dist/docs/`(AGENTS.md)。
