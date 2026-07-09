import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import * as React from "react";

/**
 * Behavioral tests for the `useBaby` hook.
 *
 * `api.getBaby` is mocked per-test to drive the three branches the app-shell
 * gate depends on: resolved (baby set), 404 (baby=null, NOT an error), and real
 * error (baby=null + error set). The `refetch` callback is also covered so the
 * `/profile` error retry path is trusted.
 *
 * TWO HARDENINGS are locked down here:
 *  - TOKEN GATE: with no token, `api.getBaby` is NEVER called and the hook
 *    rests at `{baby:null, loading:false, error:null}`; once a token appears,
 *    the fetch fires. `@/lib/auth` is mocked via a mutable `authState.token`
 *    so each test can drive the gate without an `<AuthProvider>`.
 *  - IN-FLIGHT DEDUPE: a second `load()`/`refetch()` while one is in flight
 *    rides the existing promise → `api.getBaby` called once, not twice. This
 *    is what collapses React StrictMode's dev double-mount.
 *
 * `ApiError` is referenced via `instanceof` inside the hook, so the mock must
 * expose a compatible class (the page tests use the same trick).
 */
const { authState, getBabyMock, ApiErrorMock } = vi.hoisted(() => {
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
    // Mutable token read by the `useAuth` mock; tests set this before rendering.
    authState: { token: "valid-token" as string | null },
    getBabyMock: vi.fn(),
    ApiErrorMock,
  };
});

vi.mock("@/lib/api", () => ({
  api: { getBaby: getBabyMock },
  ApiError: ApiErrorMock,
}));

vi.mock("@/lib/auth", () => ({
  // Minimal `useAuth` stand-in: only `token` drives the hook's behavior.
  useAuth: () => ({
    token: authState.token,
    isLoading: false,
    user: null,
    login: vi.fn(),
    logout: vi.fn(),
  }),
}));

import { useBaby } from "./use-baby";

const BABY = {
  id: 1,
  name: "小宝",
  birth_date: "2024-03-15",
  age_months: 10,
  gender: "male",
};

describe("useBaby", () => {
  beforeEach(() => {
    getBabyMock.mockReset();
    // Default to an authenticated session so the fetch-branch tests below
    // behave exactly as they did before the token gate was added.
    authState.token = "valid-token";
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("exposes the baby and clears loading after a successful fetch", async () => {
    getBabyMock.mockResolvedValue(BABY);

    const { result } = renderHook(() => useBaby());

    // Initial render: loading, no baby, no error.
    expect(result.current.baby).toBeNull();
    expect(result.current.loading).toBe(true);
    expect(result.current.error).toBeNull();

    // After resolve: baby set, loading cleared.
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.baby).toEqual(BABY);
    expect(result.current.error).toBeNull();
  });

  it("treats a 404 as 'no baby yet' (baby=null, NO error)", async () => {
    getBabyMock.mockRejectedValue(new ApiErrorMock(404, "No baby found"));

    const { result } = renderHook(() => useBaby());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.baby).toBeNull();
    // Critically: a 404 is not surfaced as an error — the gate relies on this
    // to redirect to /profile for the create flow rather than treating the
    // user as broken.
    expect(result.current.error).toBeNull();
  });

  it("surfaces real failures (non-404) as error with baby=null", async () => {
    getBabyMock.mockRejectedValue(new ApiErrorMock(500, "服务器开小差了"));

    const { result } = renderHook(() => useBaby());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.baby).toBeNull();
    expect(result.current.error).toBeInstanceOf(Error);
    expect(result.current.error?.message).toBe("服务器开小差了");
  });

  it("refetch re-runs the load and can recover from a prior error", async () => {
    // First call fails with a real error; the refetch resolves.
    getBabyMock
      .mockRejectedValueOnce(new ApiErrorMock(500, "网络异常"))
      .mockResolvedValueOnce(BABY);

    const { result } = renderHook(() => useBaby());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.baby).toBeNull();
    expect(result.current.error).not.toBeNull();

    // refetch drives the recovery path used by /profile's retry button.
    await act(async () => {
      await result.current.refetch();
    });

    expect(result.current.baby).toEqual(BABY);
    expect(result.current.error).toBeNull();
    expect(getBabyMock).toHaveBeenCalledTimes(2);
  });

  describe("token gate (no wasted 401)", () => {
    it("does NOT fetch and rests at loading=false when there is no token", async () => {
      authState.token = null;
      getBabyMock.mockResolvedValue(BABY);

      const { result } = renderHook(() => useBaby());

      // Settle the no-token effect (it sets loading=false synchronously, but
      // flush to be safe). No fetch should ever fire.
      await waitFor(() => expect(result.current.loading).toBe(false));
      expect(result.current.baby).toBeNull();
      expect(result.current.error).toBeNull();
      expect(getBabyMock).not.toHaveBeenCalled();
    });

    it("fetches once a token appears (auth resolves after mount)", async () => {
      // Mount with NO token (auth still resolving): no fetch.
      authState.token = null;
      getBabyMock.mockResolvedValue(BABY);

      const { result, rerender } = renderHook(() => useBaby());

      await waitFor(() => expect(result.current.loading).toBe(false));
      expect(getBabyMock).not.toHaveBeenCalled();

      // Auth resolves → token appears → re-render. The token-change guard
      // re-arms loading, the effect re-runs, and exactly one fetch fires.
      authState.token = "valid-token";
      rerender();

      await waitFor(() => expect(result.current.baby).toEqual(BABY));
      expect(getBabyMock).toHaveBeenCalledTimes(1);
    });
  });

  describe("in-flight dedupe (StrictMode double-mount + concurrent refetch)", () => {
    it("fires only ONE fetch when two refetch() calls overlap", async () => {
      // A deferred promise keeps the mount fetch in flight so the concurrent
      // refetches below can observe the dedupe.
      let resolveFetch!: (v: typeof BABY) => void;
      getBabyMock.mockImplementation(
        () =>
          new Promise((r) => {
            resolveFetch = r;
          }),
      );

      const { result } = renderHook(() => useBaby());

      // Mount fires the first (and only) fetch.
      await waitFor(() => expect(getBabyMock).toHaveBeenCalledTimes(1));

      // Two concurrent refetches while the mount fetch is still in flight —
      // both must ride the existing promise, NOT start new requests.
      act(() => {
        void result.current.refetch();
        void result.current.refetch();
      });

      expect(getBabyMock).toHaveBeenCalledTimes(1);

      // Release the in-flight promise so the hook settles and the test cleans
      // up without a dangling unresolved request. Flush the IIFE continuation
      // (await-resume → setBaby/setLoading) with a microtask tick INSIDE act,
      // then confirm the observable state outside.
      await act(async () => {
        resolveFetch(BABY);
        await Promise.resolve();
      });
      await waitFor(() => expect(result.current.loading).toBe(false));
      expect(result.current.baby).toEqual(BABY);
    });

    it("collapses a StrictMode double-mount into a single fetch", async () => {
      // A deferred promise keeps the mount fetch in flight when StrictMode
      // immediately re-runs the effect (setup → cleanup → setup).
      let resolveFetch!: (v: typeof BABY) => void;
      getBabyMock.mockImplementation(
        () =>
          new Promise((r) => {
            resolveFetch = r;
          }),
      );

      const wrapper = ({ children }: { children: ReactNode }) =>
        React.createElement(React.StrictMode, null, children);

      renderHook(() => useBaby(), { wrapper });

      // StrictMode double-invokes the mount effect in dev; the dedupe must
      // ensure only one network request results.
      await waitFor(() => expect(getBabyMock).toHaveBeenCalledTimes(1));

      await act(async () => {
        resolveFetch(BABY);
        await Promise.resolve();
      });
    });
  });
});
