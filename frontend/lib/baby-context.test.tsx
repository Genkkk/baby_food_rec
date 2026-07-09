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
 * Regression test for the shared `BabyProvider` context (P5c final-review
 * fix C1).
 *
 * THE BUG IT LOCKS DOWN:
 * Before the fix, the `(app)` layout and `/profile` each held an independent
 * `useBaby()` instance. Because the layout does NOT remount on client-side
 * `router.push`, creating a baby on `/profile` left the layout's instance
 * stale at `baby=null`, so its no-baby gate bounced the user back to
 * `/profile` in a loop. The fix is one shared `BabyProvider`; this test
 * asserts the property that breaks the loop — a `refetch()` after a
 * successful create flips the SHARED `baby` to non-null, so every consumer
 * reading `useBabyCtx()` (the layout gate included) sees the new baby.
 *
 * `api.getBaby` is mocked to return 404 (no baby) on the first call and the
 * new baby on the second; a consumer component mirrors CreateBabyForm's
 * create-success path (`api.createBaby` then `refetch`).
 */
const { getBabyMock, createBabyMock, ApiErrorMock } = vi.hoisted(() => {
  class ApiErrorMock extends Error {
    constructor(
      public status: number,
      message: string,
    ) {
      super(message);
      this.name = "ApiError";
    }
  }
  return {
    getBabyMock: vi.fn(),
    createBabyMock: vi.fn(),
    ApiErrorMock,
  };
});

vi.mock("@/lib/api", () => ({
  api: { getBaby: getBabyMock, createBaby: createBabyMock },
  ApiError: ApiErrorMock,
}));

// `useBaby` now reads `useAuth().token` to gate the fetch (no wasted 401).
// These tests exercise the SHARED-context behavior with an always-authed
// session; the token-gating branches live in use-baby.test.ts.
vi.mock("@/lib/auth", () => ({
  useAuth: () => ({
    token: "valid-token",
    isLoading: false,
    user: null,
    login: vi.fn(),
    logout: vi.fn(),
  }),
}));

import { BabyProvider, useBabyCtx } from "./baby-context";

const BABY = {
  id: 1,
  name: "小宝",
  birth_date: "2025-11-15",
  age_months: 7,
  gender: "male",
};

/**
 * Test consumer — mirrors what the `(app)` layout gate and CreateBabyForm both
 * do: read the shared baby, and (via the create button) replay CreateBabyForm's
 * success path of `api.createBaby` → `refetch`. Rendering the shared `baby`
 * as text lets us assert the gate-visible state directly.
 */
function Consumer() {
  const { baby, refetch } = useBabyCtx();
  async function handleCreate() {
    // Same sequence CreateBabyForm runs on success: create, then refresh the
    // SHARED context before any navigation.
    await createBabyMock();
    await refetch();
  }
  return (
    <div>
      <span>{baby ? baby.name : "no-baby"}</span>
      <button type="button" onClick={() => void handleCreate()}>
        create
      </button>
    </div>
  );
}

describe("BabyProvider (shared context, C1 regression)", () => {
  beforeEach(() => {
    getBabyMock.mockReset();
    createBabyMock.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("exposes baby=null when the user has no baby yet (404 path)", async () => {
    getBabyMock.mockRejectedValueOnce(new ApiErrorMock(404, "No baby found"));

    render(
      <BabyProvider>
        <Consumer />
      </BabyProvider>,
    );

    // The gate-relevant state: no baby, NOT an error. (Layout would redirect
    // to /profile from any non-/profile route.)
    expect(await screen.findByText("no-baby")).toBeTruthy();
  });

  it("refetch after a successful create updates the SHARED baby to non-null (loop fixed)", async () => {
    // First getBaby (mount) → 404 (no baby yet); second getBaby (post-create
    // refetch) → the newly-created baby. This is exactly the transition the
    // layout gate reads.
    getBabyMock
      .mockRejectedValueOnce(new ApiErrorMock(404, "No baby found"))
      .mockResolvedValueOnce(BABY);
    createBabyMock.mockResolvedValueOnce(BABY);

    render(
      <BabyProvider>
        <Consumer />
      </BabyProvider>,
    );

    // Initially: shared baby is null (gate would redirect to /profile).
    expect(await screen.findByText("no-baby")).toBeTruthy();

    // Replay CreateBabyForm's success path: create + refetch the shared state.
    await act(async () => {
      fireEvent.click(screen.getByText("create"));
    });

    // After refetch settles, the SHARED baby is non-null. The layout gate
    // (reading the same context) would now PASS on router.push("/") — the
    // redirect loop is broken. This is the core C1 invariant.
    await waitFor(() => expect(screen.getByText("小宝")).toBeTruthy());
    expect(getBabyMock).toHaveBeenCalledTimes(2);
  });

  it("shares ONE instance across multiple consumers (single /api/baby fetch)", async () => {
    // Two consumers reading the same context must see the same baby, and the
    // provider must fire exactly one initial fetch (not one per consumer).
    getBabyMock.mockResolvedValueOnce(BABY);

    function SecondConsumer() {
      const { baby } = useBabyCtx();
      return <span>{baby ? `saw:${baby.name}` : "saw:no-baby"}</span>;
    }

    render(
      <BabyProvider>
        <Consumer />
        <SecondConsumer />
      </BabyProvider>,
    );

    // Both consumers reflect the same shared baby.
    await waitFor(() => expect(screen.getByText("小宝")).toBeTruthy());
    expect(screen.getByText("saw:小宝")).toBeTruthy();
    // One fetch for both consumers — kills the duplicate /api/baby request.
    expect(getBabyMock).toHaveBeenCalledTimes(1);
  });
});
