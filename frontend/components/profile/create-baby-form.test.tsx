import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

import { ToastProvider } from "@/lib/toast";

/**
 * Behavioral tests for the CreateBabyForm.
 *
 * `api.createBaby`, `useRouter`, and the shared baby context's `refetch` are
 * mocked per-test so we can drive the happy path (fill + submit → api called +
 * shared state refetched + onCreated fired), the loading state (button
 * disabled + 「建档中…」), and the error path (rejection → error toast).
 * Validation is exercised via the name + date required-field tips.
 *
 * The form renders inside `<ToastProvider>` (mirrors production, where the app
 * shell supplies it) so the error-toast branch can be exercised without extra
 * plumbing. `useBabyCtx` is mocked to surface a `refetch` spy so we can assert
 * the create-success path refreshes the SHARED state before navigating
 * (P5c final-review fix C1).
 */
const { createBabyMock, pushMock, refetchMock, ApiErrorMock } = vi.hoisted(
  () => {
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
      createBabyMock: vi.fn(),
      pushMock: vi.fn(),
      refetchMock: vi.fn(() => Promise.resolve()),
      ApiErrorMock,
    };
  },
);

vi.mock("@/lib/api", () => ({
  api: { createBaby: createBabyMock },
  ApiError: ApiErrorMock,
}));

vi.mock("@/lib/baby-context", () => ({
  // Only `refetch` is consumed by CreateBabyForm (to refresh the shared baby
  // state after a successful create so the app-shell gate won't redirect).
  useBabyCtx: () => ({ refetch: refetchMock }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn(), refresh: vi.fn() }),
}));

import { CreateBabyForm } from "./create-baby-form";

function renderForm(onCreated?: () => void) {
  return render(
    <ToastProvider>
      <CreateBabyForm onCreated={onCreated} />
    </ToastProvider>,
  );
}

/** Fixed "today" so 月龄 computation is deterministic regardless of run date. */
const FIXED_TODAY = "2026-07-08";
const BIRTH_IN_RANGE = "2025-11-15"; // ≈ 7.8 months on FIXED_TODAY → in 6-24 range
const BIRTH_OUT_OF_RANGE = "2024-01-15"; // ≈ 29.8 months → out of range (>24)
const BIRTH_UNDER_SIX = "2026-04-15"; // ≈ 2.8 months on FIXED_TODAY → out of range (<6)

function fillName(value: string) {
  fireEvent.change(screen.getByLabelText("宝宝昵称"), {
    target: { value },
  });
}
function fillDate(value: string) {
  fireEvent.change(screen.getByLabelText("出生日期"), {
    target: { value },
  });
}
function pickGender(label: string) {
  const group = screen.getByRole("radiogroup", { name: "性别" });
  fireEvent.click(
    group.querySelector(`input[value="${label}"]`)!.parentElement!,
  );
}

describe("CreateBabyForm", () => {
  beforeEach(() => {
    createBabyMock.mockReset();
    pushMock.mockReset();
    refetchMock.mockReset();
    refetchMock.mockResolvedValue(undefined);
    // Pin "now" so 月龄 assertions are stable.
    vi.useFakeTimers({
      now: new Date(FIXED_TODAY + "T12:00:00").getTime(),
      toFake: ["Date"],
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("shows the 月龄 badge when a valid birth date is entered", () => {
    renderForm();

    fillDate(BIRTH_IN_RANGE);

    // Badge surfaces the computed month count (≈ 7 months on the fixed today).
    expect(screen.getByText(/个月/)).toBeTruthy();
  });

  it("submits name + birth_date + gender and fires onCreated on success", async () => {
    const onCreated = vi.fn();
    createBabyMock.mockResolvedValueOnce({
      id: 1,
      name: "小宝",
      birth_date: BIRTH_IN_RANGE,
      age_months: 7,
      gender: "male",
    });

    renderForm(onCreated);

    fillName("小宝");
    fillDate(BIRTH_IN_RANGE);
    // Pick the first option (男孩) via its wrapped radio input.
    pickGender("male");

    fireEvent.click(screen.getByRole("button", { name: /完成建档/ }));

    await waitFor(() => expect(createBabyMock).toHaveBeenCalledTimes(1));
    expect(createBabyMock).toHaveBeenCalledWith({
      name: "小宝",
      birth_date: BIRTH_IN_RANGE,
      gender: "male",
    });
    // The shared baby context is refreshed BEFORE navigating so the app-shell
    // no-baby gate sees the new baby (P5c final-review fix C1).
    expect(refetchMock).toHaveBeenCalledTimes(1);
    // onCreated overrides the default router.push — assert it ran, not push.
    expect(onCreated).toHaveBeenCalledTimes(1);
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("omits gender entirely when 不填 is selected (so the backend stores null)", async () => {
    createBabyMock.mockResolvedValueOnce({
      id: 2,
      name: "豆豆",
      birth_date: BIRTH_IN_RANGE,
      age_months: 7,
      gender: null,
    });

    renderForm();

    fillName("豆豆");
    fillDate(BIRTH_IN_RANGE);
    pickGender(""); // 不填

    fireEvent.click(screen.getByRole("button", { name: /完成建档/ }));

    await waitFor(() => expect(createBabyMock).toHaveBeenCalledTimes(1));
    expect(createBabyMock).toHaveBeenCalledWith({
      name: "豆豆",
      birth_date: BIRTH_IN_RANGE,
    });
    // Crucially: no `gender` key at all, so the backend gets null rather than "".
    expect(createBabyMock.mock.calls[0][0]).not.toHaveProperty("gender");
    // Shared state refreshed before navigating (P5c review C1).
    expect(refetchMock).toHaveBeenCalledTimes(1);
    // Default path: onCreated unset → router.push("/").
    expect(pushMock).toHaveBeenCalledWith("/");
  });

  it("shows a loading state on the button while submitting", async () => {
    // Never-resolving promise so the loading state persists for assertion.
    createBabyMock.mockReturnValueOnce(new Promise(() => {}));

    renderForm();

    fillName("小宝");
    fillDate(BIRTH_IN_RANGE);
    fireEvent.click(screen.getByRole("button", { name: /完成建档/ }));

    expect(await screen.findByText("建档中…")).toBeTruthy();
    // Submit button is disabled mid-flight.
    expect(
      screen.getByRole("button", { name: /建档中/ }),
    ).toHaveProperty("disabled", true);
  });

  it("surfaces an error toast and re-enables the form when createBaby rejects", async () => {
    createBabyMock.mockRejectedValueOnce(
      new ApiErrorMock(500, "服务器开小差了"),
    );

    renderForm();

    fillName("小宝");
    fillDate(BIRTH_IN_RANGE);
    fireEvent.click(screen.getByRole("button", { name: /完成建档/ }));

    expect(await screen.findByText("服务器开小差了")).toBeTruthy();
    // The button is interactive again.
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /完成建档/ }),
      ).not.toBeDisabled();
    });
    // And no navigation fired.
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("warns (but allows submit) when the computed age is outside 6-24 月龄", () => {
    renderForm();

    fillDate(BIRTH_OUT_OF_RANGE);

    // The out-of-range tip surfaces (gentle warning, not a blocker).
    expect(screen.getByText(/推荐面向 6-24 月龄/)).toBeTruthy();
    // The 月龄 badge also renders, colored amber — we just assert presence.
    expect(screen.getByText(/个月/)).toBeTruthy();

    // Still submittable (warn, not block).
    fillName("大宝");
    fireEvent.click(screen.getByRole("button", { name: /完成建档/ }));
    // createBaby fires — the warning doesn't gate submit.
    expect(createBabyMock).toHaveBeenCalled();
  });

  it("appends the <6mo expectation hint when the computed age is under 6 months", () => {
    renderForm();

    fillDate(BIRTH_UNDER_SIX); // ≈ 2.8 months → below辅食 range

    // The shared out-of-range tip is present, AND the <6mo honest addendum is
    // appended (spec §3.5): manages expectations without blocking submit.
    expect(screen.getByText(/推荐面向 6-24 月龄/)).toBeTruthy();
    expect(screen.getByText(/还没到加辅食的月龄/)).toBeTruthy();
    expect(screen.getByText(/可以先熟悉界面/)).toBeTruthy();

    // Still submittable (the hint is advisory, not a gate).
    fillName("小不点");
    fireEvent.click(screen.getByRole("button", { name: /完成建档/ }));
    expect(createBabyMock).toHaveBeenCalled();
  });

  it("does NOT show the <6mo hint when the age is over 24 months", () => {
    renderForm();

    fillDate(BIRTH_OUT_OF_RANGE); // ≈ 29.8 months → >24 branch

    // Out-of-range tip present, but the <6mo-specific addendum is absent.
    expect(screen.getByText(/推荐面向 6-24 月龄/)).toBeTruthy();
    expect(screen.queryByText(/还没到加辅食的月龄/)).toBeNull();
  });
});
