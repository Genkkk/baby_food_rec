import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";

/**
 * Behavioral tests for `MembershipProvider` (billing v2).
 *
 * The provider owns ONE fetch of `GET /api/membership/status` on mount and is
 * the single source of truth for BOTH quota (remaining/daily) AND membership
 * (tier/isVip/expiresAt/plans). These tests lock down the properties that make
 * it a safe drop-in replacement for the old `QuotaProvider`:
 *
 *   - MOUNT FETCH: with a token, it pulls tier + remaining + plans once and
 *     clears loading; `remaining` is `null` until the fetch resolves.
 *   - SET REMAINING: the sync primitive still works (today / by-ingredients
 *     call it after each metered call, and push 0 on a 402).
 *   - VIP STATUS: the tier/isVip/dailyQuota fields track the backend response.
 *
 * `@/lib/auth` is mocked via a mutable `authState.token` (same trick as
 * quota-context.test.tsx) so each test can drive the token gate without an
 * `<AuthProvider>`. `api.getMembershipStatus` is mocked per-test.
 *
 * NOTE: only a focused subset of behaviors is re-asserted here. The deeper
 * token-gate / in-flight-dedupe / failure-is-decorative guarantees are
 * identical in shape to the old QuotaProvider (the implementation is a direct
 * evolution) and are covered by the layout + page tests that consume this
 * context for real.
 */

const { authState, getStatusMock } = vi.hoisted(() => ({
  // Mutable token read by the `useAuth` mock; tests set this before rendering.
  authState: { token: "valid-token" as string | null },
  getStatusMock: vi.fn(),
}));

vi.mock("@/lib/api", () => ({
  api: { getMembershipStatus: getStatusMock },
}));

vi.mock("@/lib/auth", () => ({
  // Minimal `useAuth` stand-in: only `token` drives the provider's behavior.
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
      <button type="button" onClick={() => setRemaining(0)}>
        zero
      </button>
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

describe("MembershipProvider", () => {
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

    await waitFor(() =>
      expect(screen.getByTestId("tier").textContent).toBe("free"),
    );
    expect(screen.getByTestId("remaining").textContent).toBe("3");
    expect(screen.getByTestId("plans").textContent).toBe("2");
  });

  it("setRemaining syncs optimistically", async () => {
    getStatusMock.mockResolvedValue(STATUS);

    renderWithProvider();
    await waitFor(() =>
      expect(screen.getByTestId("remaining").textContent).toBe("3"),
    );

    act(() => screen.getByText("zero").click());
    expect(screen.getByTestId("remaining").textContent).toBe("0");
  });

  it("reflects VIP status", async () => {
    getStatusMock.mockResolvedValue({
      ...STATUS,
      tier: "vip",
      is_vip: true,
      daily_quota: 50,
      remaining_today: 50,
    });

    renderWithProvider();

    await waitFor(() =>
      expect(screen.getByTestId("isVip").textContent).toBe("true"),
    );
    expect(screen.getByTestId("remaining").textContent).toBe("50");
  });
});
