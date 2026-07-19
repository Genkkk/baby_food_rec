import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

/**
 * TopHeader membership-entry tests (billing v2 / FE-T3).
 *
 * The header adds a desktop-only「升级会员」 button that:
 *   - shows for FREE users (default `isVip: false`), linking to `/membership`
 *   - disappears once the user is VIP (`isVip: true`)
 *
 * Mock surface is intentionally minimal: `TopHeader` only reads `isVip` from
 * `useMembership`, so we only stub that field (plus `loading` + `remaining` to
 * match the hook's actual shape and keep the mock honest if `QuotaChip` ever
 * touches them). `usePathname` is pinned to `/` so no destination is flagged
 * active — the assertion is about the upgrade button, not nav state.
 */

const membershipMock = vi.hoisted(() => ({ isVip: false }));

vi.mock("@/lib/membership-context", () => ({
  useMembership: () => ({
    isVip: membershipMock.isVip,
    loading: false,
    remaining: 3,
  }),
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

import { TopHeader } from "./top-header";

beforeEach(() => {
  membershipMock.isVip = false;
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("TopHeader membership entry", () => {
  it("shows 升级会员 for a free user", () => {
    render(<TopHeader />);
    expect(screen.getByRole("link", { name: /升级会员/ })).toHaveAttribute(
      "href",
      "/membership",
    );
  });

  it("hides the upgrade button when already VIP", () => {
    membershipMock.isVip = true;
    render(<TopHeader />);
    expect(screen.queryByRole("link", { name: /升级会员/ })).toBeNull();
  });
});
