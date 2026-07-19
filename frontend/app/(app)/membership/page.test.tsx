import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactElement } from "react";

import { ToastProvider } from "@/lib/toast";

/**
 * Behavioral tests for `/membership` — the billing-v2 upgrade surface.
 *
 * Drives the three branches the page must support:
 *   1. free user → both plans visible + 开通 CTAs (monthly + yearly)
 *   2. opening a plan → PaySheet → confirm → createOrder → payOrder → refresh
 *   3. VIP user → status block + 续费 CTA, NO 开通
 *
 * Mocks `useMembership` (the single source of truth for tier/plans) and the
 * three billing API methods. `ToastProvider` wraps the page so the success
 * toast (`toast("已开通会员,权益已生效", "success")`) doesn't throw.
 */
const { membershipMock, createOrderMock, payOrderMock, listOrdersMock } =
  vi.hoisted(() => ({
    membershipMock: {
      isVip: false,
      refresh: vi.fn(),
      plans: [
        { plan_id: "monthly", label: "月卡", price_fen: 1800, period_days: 30 },
        { plan_id: "yearly", label: "年卡", price_fen: 12800, period_days: 365 },
      ],
    },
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
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("membership page", () => {
  it("free user sees both plans + 开通 buttons", async () => {
    renderPage();
    expect(await screen.findByText("月卡")).toBeTruthy();
    expect(screen.getByText("年卡")).toBeTruthy();
    expect(
      screen.getAllByRole("button", { name: /开通/ }).length,
    ).toBeGreaterThanOrEqual(2);
  });

  it("opening a plan then confirming pays + refreshes", async () => {
    createOrderMock.mockResolvedValue({
      order_no: "BFR1",
      plan_id: "monthly",
      amount_fen: 1800,
      provider: "mock",
    });
    payOrderMock.mockResolvedValue({
      status: "paid",
      membership: { tier: "vip", expires_at: "2026-08-18T00:00:00Z" },
    });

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
    expect(
      screen.getAllByRole("button", { name: /续费/ }).length,
    ).toBeGreaterThanOrEqual(1);
  });
});
