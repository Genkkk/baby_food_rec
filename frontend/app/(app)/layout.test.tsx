import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";

/**
 * Behavioral tests for the `(app)` shell guards.
 *
 * Two gates are exercised: the auth guard (loading / logged-out → /login /
 * authenticated) and the no-baby gate (baby loading / baby===null on a non-
 * /profile route → /profile / baby present → children render). `useAuth` and
 * `useBabyCtx` are both mocked per-test so each guard can be driven
 * independently of the other; the nav subcomponents render for real (they read
 * `usePathname`, also mocked) so we can assert the responsive variants land
 * together. `BabyProvider` is mocked as a pass-through so the gate logic is
 * exercised in isolation from the real shared context (covered separately in
 * lib/baby-context.test.tsx).
 *
 * `redirect` from `next/navigation` is mocked to throw `NEXT_REDIRECT` — the
 * real semantics — so the redirect tests can assert the guard actually
 * short-circuits (children never surface) rather than just that the fn fired.
 * `usePathname` is a hoisted vi.fn so the /profile-exemption test can override
 * it per-call.
 */
const USER = { id: 7, phone: "13800000000", nickname: "Mia" };
const VALID_TOKEN =
  // header.payload.sig — exp well in the future.
  `${Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url")}` +
  `.${Buffer.from(
    JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600, sub: "7" }),
  ).toString("base64url")}` +
  `.sig`;

const BABY = {
  id: 1,
  name: "小宝",
  birth_date: "2024-03-15",
  age_months: 10,
  gender: "male",
};

// vi.mock factories are hoisted above imports, so the mock fns they close over
// must also be hoisted (vi.hoisted) — otherwise they're referenced before init.
const {
  redirectMock,
  usePathnameMock,
  useAuthMock,
  useBabyCtxMock,
  useMembershipMock,
} = vi.hoisted(() => ({
  // The real `redirect` throws `NEXT_REDIRECT` to abort rendering. Mirroring
  // that here lets the redirect tests assert the guard actually short-circuits
  // (children never surface) instead of just that the fn was invoked.
  redirectMock: vi.fn((path: string) => {
    throw new Error(`NEXT_REDIRECT ${path}`);
  }),
  // Default route is "/" (non-/profile); the exemption test overrides to
  // "/profile" to exercise the gate's escape hatch.
  usePathnameMock: vi.fn(() => "/"),
  useAuthMock: vi.fn(),
  useBabyCtxMock: vi.fn(),
  useMembershipMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: redirectMock,
  usePathname: () => usePathnameMock(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/lib/auth", () => ({
  useAuth: () => useAuthMock(),
}));

vi.mock("@/lib/baby-context", () => ({
  // Pass-through provider: the gate reads `useBabyCtx()` (mocked below), so we
  // don't need the real shared state here — that's covered in
  // lib/baby-context.test.tsx.
  BabyProvider: ({ children }: { children: React.ReactNode }) => children,
  useBabyCtx: () => useBabyCtxMock(),
}));

vi.mock("@/lib/membership-context", () => ({
  // Pass-through provider: the shell mounts a real MembershipProvider in
  // production, but the guard tests don't need the real fetch (covered in
  // lib/membership-context.test.tsx). TopHeader/BottomNav read useMembership()
  // via QuotaChip to render the persistent chip, so stub it with a sane
  // resolved value.
  MembershipProvider: ({ children }: { children: React.ReactNode }) => children,
  useMembership: () => useMembershipMock(),
}));

import AppLayout from "./layout";

function renderWith(children: ReactNode = <p>protected content</p>) {
  return render(<AppLayout>{children}</AppLayout>);
}

/** Defaults that satisfy BOTH guards — individual tests override what they need. */
function authed() {
  useAuthMock.mockReturnValue({
    user: USER,
    token: VALID_TOKEN,
    isLoading: false,
    login: vi.fn(),
    logout: vi.fn(),
  });
}
function withBaby() {
  useBabyCtxMock.mockReturnValue({
    baby: BABY,
    loading: false,
    error: null,
    refetch: vi.fn(),
  });
}
/** Stubbed membership so TopHeader/BottomNav render their chips without a provider fetch. */
function withMembership() {
  useMembershipMock.mockReturnValue({
    tier: "free",
    isVip: false,
    expiresAt: null,
    dailyQuota: 3,
    plans: [],
    remaining: 2,
    loading: false,
    setRemaining: vi.fn(),
    refresh: vi.fn(),
  });
}

describe("(app) auth guard", () => {
  beforeEach(() => {
    redirectMock.mockReset();
    usePathnameMock.mockReset();
    usePathnameMock.mockReturnValue("/");
    useAuthMock.mockReset();
    useBabyCtxMock.mockReset();
    useMembershipMock.mockReset();
    // Default to a resolved baby + membership so neither gate interferes with
    // the auth-focused tests; auth tests override useAuth as needed.
    withBaby();
    withMembership();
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
    authed();

    renderWith();

    // Children are rendered.
    expect(screen.getByText("protected content")).toBeTruthy();
    // No redirect.
    expect(redirectMock).not.toHaveBeenCalled();
    // All four destinations from the shared list render in BOTH nav variants.
    // (Both variants are mounted simultaneously; visibility is CSS-driven, so
    // we assert presence rather than visual hiding.)
    // Bottom-nav renders shortLabel (推荐) for tight mobile slots; TopHeader
    // (desktop) renders the full label (今日推荐). Both variants share one
    // NAV_DESTINATIONS list, so we assert one of each here.
    expect(screen.getByText("今日推荐")).toBeTruthy(); // desktop full label
    expect(screen.getByText("推荐")).toBeTruthy(); // mobile short label
    // The "即将推出"/"即将" placeholder badges are gone — every destination
    // renders as a real link (hrefs /profile + /by-ingredients + /membership).
    expect(screen.queryByText("即将推出")).toBeNull();
    expect(screen.queryByText("即将")).toBeNull();
    const links = screen.getAllByRole("link");
    expect(links.some((a) => a.getAttribute("href") === "/profile")).toBe(true);
    expect(links.some((a) => a.getAttribute("href") === "/by-ingredients")).toBe(true);
  });
});

describe("(app) no-baby gate", () => {
  beforeEach(() => {
    redirectMock.mockReset();
    usePathnameMock.mockReset();
    usePathnameMock.mockReturnValue("/");
    useAuthMock.mockReset();
    useBabyCtxMock.mockReset();
    useMembershipMock.mockReset();
    // Auth + membership are always resolved in this block — we're exercising
    // the baby gate.
    authed();
    withMembership();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders the loading spinner while the baby profile is loading", () => {
    useBabyCtxMock.mockReturnValue({
      baby: null,
      loading: true,
      error: null,
      refetch: vi.fn(),
    });

    renderWith();

    expect(screen.getByRole("status")).toBeTruthy();
    // The protected content is not surfaced while we're still resolving.
    expect(screen.queryByText("protected content")).toBeNull();
    expect(redirectMock).not.toHaveBeenCalled();
  });

  it("redirects to /profile when there is no baby and the route is not /profile", () => {
    useBabyCtxMock.mockReturnValue({
      baby: null,
      loading: false,
      error: null,
      refetch: vi.fn(),
    });

    // usePathname is "/" (default) — not /profile — so the gate redirects.
    expect(() => renderWith()).toThrow(/NEXT_REDIRECT/);
    expect(redirectMock).toHaveBeenCalledWith("/profile");
  });

  it("does NOT redirect when there is no baby but the route is /profile", () => {
    useBabyCtxMock.mockReturnValue({
      baby: null,
      loading: false,
      error: null,
      refetch: vi.fn(),
    });
    // Override the per-call pathname so the gate's exemption is exercised —
    // the create form lives at /profile and must mount even with baby===null.
    usePathnameMock.mockReturnValue("/profile");

    renderWith();

    expect(screen.getByText("protected content")).toBeTruthy();
    expect(redirectMock).not.toHaveBeenCalled();
  });

  it("renders children when a baby exists (gate passes)", () => {
    withBaby();

    renderWith();

    expect(screen.getByText("protected content")).toBeTruthy();
    expect(redirectMock).not.toHaveBeenCalled();
  });
});
