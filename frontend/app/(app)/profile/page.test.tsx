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
 * Behavioral tests for the `/profile` page shell.
 *
 * `useBaby` is mocked per-test to drive the three branches: loading (spinner),
 * baby===null (renders `<CreateBabyForm>`), and baby present (renders the
 * placeholder summary until Task 3 swaps in `<ProfileEdit>`). `api.createBaby`
 * is also mocked so the real CreateBabyForm (rendered for the no-baby case)
 * doesn't try to hit the network.
 */
const { useBabyMock, createBabyMock, pushMock, ApiErrorMock } = vi.hoisted(
  () => ({
    useBabyMock: vi.fn(),
    createBabyMock: vi.fn(),
    pushMock: vi.fn(),
    ApiErrorMock: class ApiErrorMock extends Error {
      constructor(
        public status: number,
        message: string,
      ) {
        super(message);
        this.name = "ApiError";
      }
    },
  }),
);

vi.mock("@/lib/use-baby", () => ({
  useBaby: () => useBabyMock(),
}));

vi.mock("@/lib/api", () => ({
  api: { createBaby: createBabyMock },
  ApiError: ApiErrorMock,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn(), refresh: vi.fn() }),
}));

import ProfilePage from "./page";

const BABY = {
  id: 1,
  name: "小宝",
  birth_date: "2024-03-15",
  age_months: 10,
  gender: "male",
};

describe("/profile", () => {
  beforeEach(() => {
    useBabyMock.mockReset();
    createBabyMock.mockReset();
    pushMock.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders the warm loading spinner while the baby profile resolves", () => {
    useBabyMock.mockReturnValue({
      baby: null,
      loading: true,
      error: null,
      refetch: vi.fn(),
    });

    render(<ToastProvider><ProfilePage /></ToastProvider>);

    expect(screen.getByRole("status")).toBeTruthy();
    expect(screen.getByText(/正在加载宝宝档案/)).toBeTruthy();
  });

  it("renders the create form (with 建档引导 copy) when there is no baby", () => {
    useBabyMock.mockReturnValue({
      baby: null,
      loading: false,
      error: null,
      refetch: vi.fn(),
    });

    render(<ToastProvider><ProfilePage /></ToastProvider>);

    // The form's hero copy surfaces — this is the 建档引导 entry point the
    // layout gate redirects to. The form fields are also present.
    expect(screen.getByText("给宝宝建档")).toBeTruthy();
    expect(screen.getByLabelText("宝宝昵称")).toBeTruthy();
    expect(screen.getByLabelText("出生日期")).toBeTruthy();
    expect(screen.getByRole("radiogroup", { name: "性别" })).toBeTruthy();
  });

  it("renders a minimal placeholder summary when a baby exists", () => {
    useBabyMock.mockReturnValue({
      baby: BABY,
      loading: false,
      error: null,
      refetch: vi.fn(),
    });

    render(<ToastProvider><ProfilePage /></ToastProvider>);

    // The placeholder header (Task 3 will replace this surface).
    expect(screen.getByText("宝宝档案")).toBeTruthy();
    // The baby's name + month count surface as a read-only summary.
    expect(screen.getByText(BABY.name)).toBeTruthy();
    expect(screen.getByText(`${BABY.age_months} 个月`)).toBeTruthy();
    // The create form is NOT rendered.
    expect(screen.queryByText("给宝宝建档")).toBeNull();
    expect(screen.queryByLabelText("宝宝昵称")).toBeNull();
  });

  it("routes to / on successful create (onCreated wires router.push)", async () => {
    useBabyMock.mockReturnValue({
      baby: null,
      loading: false,
      error: null,
      refetch: vi.fn(),
    });
    createBabyMock.mockResolvedValueOnce(BABY);

    render(<ToastProvider><ProfilePage /></ToastProvider>);

    fireEvent.change(screen.getByLabelText("宝宝昵称"), {
      target: { value: BABY.name },
    });
    fireEvent.change(screen.getByLabelText("出生日期"), {
      target: { value: BABY.birth_date },
    });
    fireEvent.click(screen.getByRole("button", { name: /完成建档/ }));

    await waitFor(() => expect(createBabyMock).toHaveBeenCalledTimes(1));
    expect(pushMock).toHaveBeenCalledWith("/");
  });

  it("renders an error state with retry when useBaby surfaces a real error", () => {
    const refetch = vi.fn();
    useBabyMock.mockReturnValue({
      baby: null,
      loading: false,
      error: new Error("网络异常"),
      refetch,
    });

    render(<ToastProvider><ProfilePage /></ToastProvider>);

    expect(screen.getByText("加载失败")).toBeTruthy();
    expect(screen.getByText("网络异常")).toBeTruthy();
    // Retry invokes the hook's refetch.
    fireEvent.click(screen.getByRole("button", { name: /重试/ }));
    expect(refetch).toHaveBeenCalled();
  });
});
