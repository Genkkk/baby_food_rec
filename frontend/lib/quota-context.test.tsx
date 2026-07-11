import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

/**
 * Behavioral tests for the shared `QuotaProvider` context (journey-UX Task 3).
 *
 * The provider owns ONE fetch of `GET /api/credits/remaining` on mount and feeds
 * the persistent indicator rendered in the desktop top-header + the mobile
 * bottom-nav strip. These tests lock down the properties that make that safe:
 *
 *   - MOUNT FETCH: with a token, it pulls remaining + daily once and clears
 *     loading; `remaining` is `null` until the fetch resolves (no flash of 0).
 *   - TOKEN GATE: with no token it rests at `{remaining:null, loading:false}`
 *     and fires NO request; once a token appears the fetch fires.
 *   - SET REMAINING: the sync primitive updates the consumer-visible count
 *     without a refetch (this is what today / by-ingredients call after each
 *     metered call, and what they push 0 to on a 402).
 *   - REFRESH: an explicit re-pull lands the live value.
 *   - IN-FLIGHT DEDUPE: concurrent refresh() calls share one request.
 *   - FAILURE IS DECORATIVE: a rejected fetch leaves remaining at null (no
 *     error state, no crash) — quota never blocks the app.
 *
 * `@/lib/auth` is mocked via a mutable `authState.token` (same trick as
 * use-baby.test.ts) so each test can drive the token gate without an
 * `<AuthProvider>`. `api.getRemaining` is mocked per-test.
 */

const { authState, getRemainingMock } = vi.hoisted(() => ({
  // Mutable token read by the `useAuth` mock; tests set this before rendering.
  authState: { token: "valid-token" as string | null },
  getRemainingMock: vi.fn(),
}));

vi.mock("@/lib/api", () => ({
  api: { getRemaining: getRemainingMock },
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

import { QuotaProvider, useQuota } from "./quota-context";

/**
 * Test consumer — mirrors what TopHeader / BottomNav do: read the shared quota
 * and render the count (or a loading sentinel while remaining is null). Buttons
 * expose `setRemaining` and `refresh` so tests can drive them.
 */
function Consumer() {
  const { remaining, daily, loading, setRemaining, refresh } = useQuota();
  return (
    <div>
      <span data-testid="remaining">
        {loading ? "loading" : remaining === null ? "null" : String(remaining)}
      </span>
      <span data-testid="daily">{daily}</span>
      <button type="button" onClick={() => setRemaining(0)}>
        set-zero
      </button>
      <button type="button" onClick={() => setRemaining(5)}>
        set-five
      </button>
      <button type="button" onClick={() => void refresh()}>
        refresh
      </button>
    </div>
  );
}

function renderWithProvider() {
  return render(
    <QuotaProvider>
      <Consumer />
    </QuotaProvider>,
  );
}

describe("QuotaProvider", () => {
  beforeEach(() => {
    getRemainingMock.mockReset();
    authState.token = "valid-token";
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("fetches remaining + daily on mount and clears loading", async () => {
    getRemainingMock.mockResolvedValue({
      remaining_free_calls: 2,
      daily_free_calls: 3,
    });

    renderWithProvider();

    // Initially: loading (remaining is null, NOT a flash of 0).
    expect(screen.getByTestId("remaining").textContent).toBe("loading");

    // After resolve: remaining + daily land, loading clears.
    expect(await screen.findByTestId("remaining")).toHaveTextContent("2");
    expect(screen.getByTestId("daily").textContent).toBe("3");
    expect(getRemainingMock).toHaveBeenCalledTimes(1);
  });

  it("exposes remaining=null (NOT 0) while the first fetch is in flight", async () => {
    // A deferred promise keeps the fetch in flight so we can observe the
    // pre-resolve state — the chip must render a skeleton, not a flash of 0.
    let resolveFetch!: (v: {
      remaining_free_calls: number;
      daily_free_calls: number;
    }) => void;
    getRemainingMock.mockImplementation(
      () =>
        new Promise((r) => {
          resolveFetch = r;
        }),
    );

    renderWithProvider();

    expect(screen.getByTestId("remaining").textContent).toBe("loading");
    expect(getRemainingMock).toHaveBeenCalledTimes(1);

    // Release so the hook settles and the test cleans up cleanly.
    await act(async () => {
      resolveFetch({ remaining_free_calls: 1, daily_free_calls: 3 });
      await Promise.resolve();
    });
    expect(screen.getByTestId("remaining").textContent).toBe("1");
  });

  it("setRemaining updates the consumer-visible count without a refetch", async () => {
    getRemainingMock.mockResolvedValue({
      remaining_free_calls: 3,
      daily_free_calls: 3,
    });

    renderWithProvider();
    expect(await screen.findByTestId("remaining")).toHaveTextContent("3");

    // setRemaining(5) — the sync primitive today / by-ingredients use after a
    // metered call. No new fetch.
    fireEvent.click(screen.getByText("set-five"));
    expect(screen.getByTestId("remaining").textContent).toBe("5");

    // setRemaining(0) — what a caller pushes on a caught 402.
    fireEvent.click(screen.getByText("set-zero"));
    expect(screen.getByTestId("remaining").textContent).toBe("0");

    // Still only the single mount fetch — setRemaining is pure local state.
    expect(getRemainingMock).toHaveBeenCalledTimes(1);
  });

  it("refresh() re-pulls the live value from the backend", async () => {
    getRemainingMock
      .mockResolvedValueOnce({ remaining_free_calls: 3, daily_free_calls: 3 })
      .mockResolvedValueOnce({ remaining_free_calls: 1, daily_free_calls: 3 });

    renderWithProvider();
    expect(await screen.findByTestId("remaining")).toHaveTextContent("3");

    fireEvent.click(screen.getByText("refresh"));
    expect(await screen.findByTestId("remaining")).toHaveTextContent("1");
    expect(getRemainingMock).toHaveBeenCalledTimes(2);
  });

  it("does NOT fetch and rests at loading=false when there is no token", async () => {
    authState.token = null;
    getRemainingMock.mockResolvedValue({
      remaining_free_calls: 3,
      daily_free_calls: 3,
    });

    renderWithProvider();

    // Settle the no-token effect. No fetch should ever fire.
    await waitFor(() =>
      expect(screen.getByTestId("remaining").textContent).toBe("null"),
    );
    expect(getRemainingMock).not.toHaveBeenCalled();
  });

  it("fetches once a token appears (auth resolves after mount)", async () => {
    // Mount with NO token (auth still resolving): no fetch.
    authState.token = null;
    getRemainingMock.mockResolvedValue({
      remaining_free_calls: 2,
      daily_free_calls: 3,
    });

    const { rerender } = renderWithProvider();

    await waitFor(() =>
      expect(screen.getByTestId("remaining").textContent).toBe("null"),
    );
    expect(getRemainingMock).not.toHaveBeenCalled();

    // Auth resolves → token appears → re-render. The token-change guard re-arms
    // loading, the effect re-runs, and exactly one fetch fires.
    authState.token = "valid-token";
    rerender(
      <QuotaProvider>
        <Consumer />
      </QuotaProvider>,
    );

    expect(await screen.findByTestId("remaining")).toHaveTextContent("2");
    expect(getRemainingMock).toHaveBeenCalledTimes(1);
  });

  it("dedupes concurrent refresh() calls into a single fetch", async () => {
    // A deferred promise keeps the mount fetch in flight so the concurrent
    // refreshes below can observe the dedupe.
    let resolveFetch!: (v: {
      remaining_free_calls: number;
      daily_free_calls: number;
    }) => void;
    getRemainingMock.mockImplementation(
      () =>
        new Promise((r) => {
          resolveFetch = r;
        }),
    );

    renderWithProvider();

    // Mount fires the first (and only) fetch.
    await waitFor(() => expect(getRemainingMock).toHaveBeenCalledTimes(1));

    // Two concurrent refreshes while the mount fetch is still in flight —
    // both must ride the existing promise, NOT start new requests.
    fireEvent.click(screen.getByText("refresh"));
    fireEvent.click(screen.getByText("refresh"));
    expect(getRemainingMock).toHaveBeenCalledTimes(1);

    // Release the in-flight promise so the hook settles.
    await act(async () => {
      resolveFetch({ remaining_free_calls: 2, daily_free_calls: 3 });
      await Promise.resolve();
    });
    expect(screen.getByTestId("remaining").textContent).toBe("2");
  });

  it("treats a failed fetch as decorative (remaining stays null, no crash)", async () => {
    // Quota must never block the app — a failed /remaining leaves remaining at
    // null so the chip keeps showing its skeleton; no error state surfaces.
    getRemainingMock.mockRejectedValue(new Error("network down"));

    renderWithProvider();

    await waitFor(() =>
      expect(screen.getByTestId("remaining").textContent).toBe("null"),
    );
    // A subsequent setRemaining still recovers a visible count (e.g. once a
    // metered call lands its post-call count).
    fireEvent.click(screen.getByText("set-five"));
    expect(screen.getByTestId("remaining").textContent).toBe("5");
  });
});
