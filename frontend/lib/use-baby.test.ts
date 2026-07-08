import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";

/**
 * Behavioral tests for the `useBaby` hook.
 *
 * `api.getBaby` is mocked per-test to drive the three branches the app-shell
 * gate depends on: resolved (baby set), 404 (baby=null, NOT an error), and
 * real error (baby=null + error set). The `refetch` callback is also covered so
 * the `/profile` error retry path is trusted.
 *
 * `ApiError` is referenced via `instanceof` inside the hook, so the mock must
 * expose a compatible class (the page tests use the same trick).
 */
const { getBabyMock, ApiErrorMock } = vi.hoisted(() => {
  class ApiErrorMock extends Error {
    constructor(
      public status: number,
      message: string,
    ) {
      super(message);
      this.name = "ApiError";
    }
  }
  return { getBabyMock: vi.fn(), ApiErrorMock };
});

vi.mock("@/lib/api", () => ({
  api: { getBaby: getBabyMock },
  ApiError: ApiErrorMock,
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
});
