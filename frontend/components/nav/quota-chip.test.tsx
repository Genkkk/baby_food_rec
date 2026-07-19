import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

/**
 * QuotaChip upgrade-CTA tests (billing v2 / FE-T5).
 *
 * When the chip reads the exhausted state (`remaining <= 0`) it appends a
 * 「升级解锁」 link to `/membership` next to the count — the persistent
 * indicator is one of the three upgrade touchpoints (alongside today's
 * quota-exhausted state and the by-ingredients VIP gate). The link is absent
 * when the user still has quota, so the chip stays compact in the common case.
 *
 * Mock surface is intentionally minimal: `QuotaChip` only reads `remaining` +
 * `loading` from `useMembership`, so we stub just those (plus `isVip: false` to
 * keep the mock honest with the hook's real shape).
 */
const quotaMock = vi.hoisted(() => ({ remaining: 0, loading: false }));

vi.mock("@/lib/membership-context", () => ({
  useMembership: () => ({
    remaining: quotaMock.remaining,
    loading: quotaMock.loading,
    isVip: false,
  }),
}));

import { QuotaChip } from "./quota-chip";

beforeEach(() => {
  quotaMock.remaining = 0;
  quotaMock.loading = false;
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("QuotaChip upgrade CTA", () => {
  it("shows 升级解锁 link when exhausted", () => {
    quotaMock.remaining = 0;
    render(<QuotaChip />);
    expect(
      screen.getByRole("link", { name: /升级解锁/ }),
    ).toHaveAttribute("href", "/membership");
  });

  it("no upgrade link when remaining > 0", () => {
    quotaMock.remaining = 3;
    render(<QuotaChip />);
    expect(screen.queryByRole("link", { name: /升级解锁/ })).toBeNull();
  });
});
