import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";

/**
 * Behavioral tests for the `(app)` auth guard.
 *
 * `useAuth` is mocked per-test to drive the three guard branches: loading,
 * logged-out (→ redirect), and authenticated (→ children + nav rendered). The
 * nav subcomponents are rendered for real (they read `usePathname`, also mocked)
 * so we can assert the responsive variants land in the DOM together.
 *
 * `redirect` from `next/navigation` is mocked as a plain `vi.fn()` — the real
 * function throws `NEXT_REDIRECT` to short-circuit rendering; here we just want
 * to assert it was invoked, so we replace it with a no-op stub and let the
 * component render its tail. That's fine because the authenticated test (the
 * only one that walks past the redirect call) sets a token.
 */
const USER = { id: 7, phone: "13800000000", nickname: "Mia" };
const VALID_TOKEN =
  // header.payload.sig — exp well in the future.
  `${Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url")}` +
  `.${Buffer.from(
    JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600, sub: "7" }),
  ).toString("base64url")}` +
  `.sig`;

// vi.mock factories are hoisted above imports, so the mock fns they close over
// must also be hoisted (vi.hoisted) — otherwise they're referenced before init.
const { redirectMock, useAuthMock } = vi.hoisted(() => ({
  // The real `redirect` throws `NEXT_REDIRECT` to abort rendering. Mirroring
  // that here lets the no-token test assert the guard actually short-circuits
  // (children never surface) instead of just that the fn was invoked.
  redirectMock: vi.fn((path: string) => {
    throw new Error(`NEXT_REDIRECT ${path}`);
  }),
  useAuthMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: redirectMock,
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/lib/auth", () => ({
  useAuth: () => useAuthMock(),
}));

import AppLayout from "./layout";

function renderWith(children: ReactNode = <p>protected content</p>) {
  return render(<AppLayout>{children}</AppLayout>);
}

describe("(app) auth guard", () => {
  beforeEach(() => {
    redirectMock.mockReset();
    useAuthMock.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders the loading spinner (and does NOT redirect) while auth is loading", () => {
    useAuthMock.mockReturnValue({
      user: null,
      token: null,
      isLoading: true,
      login: vi.fn(),
      logout: vi.fn(),
    });

    renderWith();

    // The spinner carries role="status" + the "正在准备…" copy.
    expect(screen.getByRole("status")).toBeTruthy();
    expect(screen.getByText(/正在准备/)).toBeTruthy();
    // The protected copy is not rendered.
    expect(screen.queryByText("protected content")).toBeNull();
    expect(redirectMock).not.toHaveBeenCalled();
  });

  it("redirects to /login when there is no token after loading completes", () => {
    useAuthMock.mockReturnValue({
      user: null,
      token: null,
      isLoading: false,
      login: vi.fn(),
      logout: vi.fn(),
    });

    // The guard short-circuits via redirect() throwing NEXT_REDIRECT — mirroring
    // production semantics (children never render on the logged-out path).
    expect(() => renderWith()).toThrow(/NEXT_REDIRECT/);
    expect(redirectMock).toHaveBeenCalledWith("/login");
  });

  it("renders children plus both responsive nav variants when a token is present", () => {
    useAuthMock.mockReturnValue({
      user: USER,
      token: VALID_TOKEN,
      isLoading: false,
      login: vi.fn(),
      logout: vi.fn(),
    });

    renderWith();

    // Children are rendered.
    expect(screen.getByText("protected content")).toBeTruthy();
    // No redirect.
    expect(redirectMock).not.toHaveBeenCalled();
    // All three destinations from the shared list render in BOTH nav variants.
    // (Both variants are mounted simultaneously; visibility is CSS-driven, so
    // we assert presence rather than visual hiding.)
    const todayMatches = screen.getAllByText("今日推荐");
    // Two occurrences: bottom-nav active tab label + desktop top-header active link.
    expect(todayMatches).toHaveLength(2);
    // Placeholder destinations are labeled with "即将推出" (desktop) and "即将"
    // (mobile) — at least one of each confirms both variants rendered.
    expect(screen.getAllByText("即将推出").length).toBeGreaterThan(0);
    expect(screen.getAllByText("即将").length).toBeGreaterThan(0);
  });
});
