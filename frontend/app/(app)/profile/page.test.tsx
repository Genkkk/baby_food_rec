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
 * `useBabyCtx` (the shared baby context) is mocked per-test to drive the three
 * branches: loading (spinner), baby===null (renders `<CreateBabyForm>`), and
 * baby present (renders `<ProfileEdit>`). `api.*` is mocked so the real
 * ProfileEdit (rendered for the baby-present case) doesn't hit the network —
 * its section bodies stub their fetches to resolve empty, which is enough for
 * the shell assertions.
 */
const { useBabyCtxMock, apiMock, pushMock, ApiErrorMock } = vi.hoisted(() => ({
  useBabyCtxMock: vi.fn(),
  apiMock: {
    createBaby: vi.fn(),
    updateBaby: vi.fn(),
    getAllergens: vi.fn(),
    putAllergens: vi.fn(),
    getPreferences: vi.fn(),
    putPreferences: vi.fn(),
    getIngredients: vi.fn(),
    getTriedIngredients: vi.fn(),
  },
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
}));

vi.mock("@/lib/baby-context", () => ({
  useBabyCtx: () => useBabyCtxMock(),
}));

vi.mock("@/lib/api", () => ({
  api: apiMock,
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

/** Default happy-path api mocks for the baby-present branch (empty data). */
function happyApi() {
  apiMock.getIngredients.mockResolvedValue([]);
  apiMock.getAllergens.mockResolvedValue({ confirmed: [], avoidance: [] });
  apiMock.getPreferences.mockResolvedValue({ liked: [], disliked: [] });
  apiMock.getTriedIngredients.mockResolvedValue([]);
}

describe("/profile", () => {
  beforeEach(() => {
    useBabyCtxMock.mockReset();
    pushMock.mockReset();
    Object.values(apiMock).forEach((m) => m.mockReset());
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders the warm loading spinner while the baby profile resolves", () => {
    useBabyCtxMock.mockReturnValue({
      baby: null,
      loading: true,
      error: null,
      refetch: vi.fn(),
    });

    render(
      <ToastProvider>
        <ProfilePage />
      </ToastProvider>,
    );

    expect(screen.getByRole("status")).toBeTruthy();
    expect(screen.getByText(/正在加载宝宝档案/)).toBeTruthy();
  });

  it("renders the create form (with 建档引导 copy) when there is no baby", () => {
    useBabyCtxMock.mockReturnValue({
      baby: null,
      loading: false,
      error: null,
      refetch: vi.fn(),
    });

    render(
      <ToastProvider>
        <ProfilePage />
      </ToastProvider>,
    );

    // The form's hero copy surfaces — this is the 建档引导 entry point the
    // layout gate redirects to. The form fields are also present.
    expect(screen.getByText("给宝宝建档")).toBeTruthy();
    expect(screen.getByLabelText("宝宝昵称")).toBeTruthy();
    expect(screen.getByLabelText("出生日期")).toBeTruthy();
    expect(screen.getByRole("radiogroup", { name: "性别" })).toBeTruthy();
  });

  it("renders <ProfileEdit> (4 sections) when a baby exists", async () => {
    happyApi();
    useBabyCtxMock.mockReturnValue({
      baby: BABY,
      loading: false,
      error: null,
      refetch: vi.fn(),
    });

    render(
      <ToastProvider>
        <ProfilePage />
      </ToastProvider>,
    );

    // Header + 4 section titles surface. (Basics/Allergens/Preferences/Tried.)
    expect(screen.getByText("宝宝档案")).toBeTruthy();
    expect(await screen.findByText("基础信息")).toBeTruthy();
    expect(screen.getByText("过敏")).toBeTruthy();
    expect(screen.getByText("偏好")).toBeTruthy();
    expect(screen.getByText("已尝试食材")).toBeTruthy();

    // The create form is NOT rendered.
    expect(screen.queryByText("给宝宝建档")).toBeNull();
    // The basics section exposes the editable name field (the placeholder's
    // read-only row is gone).
    expect(screen.getByLabelText("宝宝昵称")).toBeTruthy();
  });

  it("routes to / on successful create (onCreated wires router.push)", async () => {
    useBabyCtxMock.mockReturnValue({
      baby: null,
      loading: false,
      error: null,
      refetch: vi.fn(),
    });
    apiMock.createBaby.mockResolvedValueOnce(BABY);

    render(
      <ToastProvider>
        <ProfilePage />
      </ToastProvider>,
    );

    fireEvent.change(screen.getByLabelText("宝宝昵称"), {
      target: { value: BABY.name },
    });
    fireEvent.change(screen.getByLabelText("出生日期"), {
      target: { value: BABY.birth_date },
    });
    fireEvent.click(screen.getByRole("button", { name: /完成建档/ }));

    await waitFor(() => expect(apiMock.createBaby).toHaveBeenCalledTimes(1));
    expect(pushMock).toHaveBeenCalledWith("/");
  });

  it("renders an error state with retry when useBaby surfaces a real error", () => {
    const refetch = vi.fn();
    useBabyCtxMock.mockReturnValue({
      baby: null,
      loading: false,
      error: new Error("网络异常"),
      refetch,
    });

    render(
      <ToastProvider>
        <ProfilePage />
      </ToastProvider>,
    );

    expect(screen.getByText("加载失败")).toBeTruthy();
    expect(screen.getByText("网络异常")).toBeTruthy();
    // Retry invokes the hook's refetch.
    fireEvent.click(screen.getByRole("button", { name: /重试/ }));
    expect(refetch).toHaveBeenCalled();
  });
});
