import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

import { ToastProvider } from "@/lib/toast";
import type {
  ByIngredientsResponse,
  Ingredient,
} from "@/lib/types";

/**
 * Behavioral tests for the `/by-ingredients` page.
 *
 * `api.getIngredients` is mocked to seed a small catalog (so the picker renders
 * real grouped chips) and `api.byIngredients` is mocked per-test to drive each
 * branch of the result state machine: success-with-meal (+ missing), no-match
 * (meals[meal] null), and rejection (error + retry). The submit-disabled gate
 * is also covered.
 *
 * The matched meal renders through the real `MealCard` component, so these
 * tests also cover that the by-ingredients page wires it correctly (meal name
 * surfaces, missing callout reads the backend's `missing` list).
 */

const { getIngredientsMock, byIngredientsMock, setRemainingMock, ApiErrorMock } =
  vi.hoisted(() => {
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
      getIngredientsMock: vi.fn(),
      byIngredientsMock: vi.fn(),
      // The page now syncs the global quota indicator after each metered call
      // (journey-UX Task 3). Capture setRemaining to assert the wiring.
      setRemainingMock: vi.fn(),
      ApiErrorMock,
    };
  });

vi.mock("@/lib/api", () => ({
  api: {
    getIngredients: getIngredientsMock,
    byIngredients: byIngredientsMock,
  },
  ApiError: ApiErrorMock,
}));

// Quota indicator is global now; this page still calls `useMembership()` to
// sync after a by-ingredients call, so stub the context. The membership-
// specific fields (tier/isVip/expiresAt/dailyQuota/plans) are filled with sane
// free-tier defaults — this page itself doesn't read them, but the hook
// contract requires them to be present.
vi.mock("@/lib/membership-context", () => ({
  useMembership: () => ({
    tier: "free" as const,
    isVip: false,
    expiresAt: null,
    dailyQuota: 3,
    plans: [],
    remaining: 3,
    loading: false,
    setRemaining: setRemainingMock,
    refresh: vi.fn(),
  }),
}));

import ByIngredientsPage from "./page";

const CATALOG: Ingredient[] = [
  { id: 1, name: "南瓜", category: "蔬菜", allergen_group: null },
  { id: 2, name: "胡萝卜", category: "蔬菜", allergen_group: null },
  { id: 3, name: "鸡蛋", category: "肉禽蛋", allergen_group: "蛋类" },
  { id: 4, name: "苹果", category: "水果", allergen_group: null },
];

function renderPage() {
  return render(
    <ToastProvider>
      <ByIngredientsPage />
    </ToastProvider>,
  );
}

/** Open the picker, toggle the named catalog chips, pick a meal, submit. */
async function selectAndSubmit(names: string[], mealLabel: string) {
  // Wait for the catalog to render.
  for (const n of names) {
    expect(await screen.findByRole("button", { name: n })).not.toBeNull();
  }
  for (const n of names) {
    fireEvent.click(screen.getByRole("button", { name: n }));
  }
  // Meal selector labels are the MEALS labels (早餐 / 午餐 / 晚餐 / 加餐).
  fireEvent.click(screen.getByRole("radio", { name: mealLabel }));
  fireEvent.click(screen.getByRole("button", { name: /^找食谱/ }));
}

describe("/by-ingredients", () => {
  beforeEach(() => {
    getIngredientsMock.mockReset();
    byIngredientsMock.mockReset();
    setRemainingMock.mockReset();
    getIngredientsMock.mockResolvedValue(CATALOG);
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders the catalog grouped by category on mount", async () => {
    renderPage();

    // Categories surface as group labels.
    expect(await screen.findByText("蔬菜")).toBeTruthy();
    expect(screen.getByText("肉禽蛋")).toBeTruthy();
    expect(screen.getByText("水果")).toBeTruthy();

    // Catalog chips are present as toggle buttons (aria-pressed).
    expect(screen.getByRole("button", { name: "南瓜" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("disables 找食谱 until ≥1 ingredient AND a meal are selected", async () => {
    renderPage();
    await screen.findByText("蔬菜");

    const submit = await screen.findByRole("button", { name: /^找食谱/ });
    expect(submit).toBeDisabled();

    // Pick an ingredient only — still disabled.
    fireEvent.click(screen.getByRole("button", { name: "南瓜" }));
    expect(submit).toBeDisabled();

    // Now also pick a meal — enabled.
    fireEvent.click(screen.getByRole("radio", { name: "午餐" }));
    expect(submit).not.toBeDisabled();
  });

  it("renders MealCard name + 还差 list on a successful match with missing", async () => {
    const response: ByIngredientsResponse = {
      meals: {
        breakfast: null,
        lunch: {
          recipe_id: 42,
          name: "南瓜鸡蛋软饭",
          texture: "细碎",
          prep_min: 10,
          cook_min: 20,
          tags: ["补铁"],
        },
        dinner: null,
        snack: null,
      },
      llm_explanation: "用您手边的南瓜搭配鸡蛋,补铁又好消化。",
      missing: ["小米", "西兰花"],
      remaining_free_calls: 2,
    };
    byIngredientsMock.mockResolvedValueOnce(response);

    renderPage();

    await selectAndSubmit(["南瓜", "鸡蛋"], "午餐");

    // byIngredients was called with (meal, names).
    await waitFor(() => expect(byIngredientsMock).toHaveBeenCalledTimes(1));
    expect(byIngredientsMock).toHaveBeenCalledWith(
      "lunch",
      expect.arrayContaining(["南瓜", "鸡蛋"]),
    );

    // Matched recipe name surfaces via the reused MealCard.
    expect(await screen.findByText("南瓜鸡蛋软饭")).toBeTruthy();

    // Missing callout surfaces both missing ingredients.
    expect(screen.getByText(/还差 2 样/)).toBeTruthy();
    expect(screen.getByText(/小米、西兰花/)).toBeTruthy();

    // AI explanation renders verbatim.
    expect(screen.getByText(response.llm_explanation!)).toBeTruthy();

    // The global quota indicator is pushed the post-call count (journey-UX
    // Task 3 sync wiring).
    expect(setRemainingMock).toHaveBeenCalledWith(2);
  });

  it("renders 还差 with a single ingredient (no list join edge case)", async () => {
    const response: ByIngredientsResponse = {
      meals: {
        breakfast: null,
        lunch: {
          recipe_id: 7,
          name: "南瓜泥",
          texture: "泥糊状",
          prep_min: 5,
          cook_min: 15,
          tags: [],
        },
        dinner: null,
        snack: null,
      },
      llm_explanation: null,
      missing: ["黄油"],
      remaining_free_calls: 1,
    };
    byIngredientsMock.mockResolvedValueOnce(response);

    renderPage();

    await selectAndSubmit(["南瓜"], "午餐");

    expect(await screen.findByText("南瓜泥")).toBeTruthy();
    expect(screen.getByText(/还差 1 样/)).toBeTruthy();
    expect(screen.getByText(/^黄油$/)).toBeTruthy();
    // No AI explanation rendered when null.
    expect(screen.queryByText("AI 搭配理由")).toBeNull();
  });

  it("renders 没找到 empty state when the matched slot is null", async () => {
    byIngredientsMock.mockResolvedValueOnce({
      meals: { breakfast: null, lunch: null, dinner: null, snack: null },
      llm_explanation: null,
      missing: [],
    });

    renderPage();

    await selectAndSubmit(["苹果"], "加餐");

    expect(await screen.findByText("没找到")).toBeTruthy();
    expect(
      screen.getByText(/试试加更多食材,或换个餐次/),
    ).toBeTruthy();
    // No MealCard name leaked in.
    expect(screen.queryByText("AI 搭配理由")).toBeNull();
  });

  it("renders 查找失败 + retry on a rejected submit, and retry re-calls byIngredients", async () => {
    byIngredientsMock
      .mockRejectedValueOnce(new ApiErrorMock(500, "服务器开小差了"));

    renderPage();

    await selectAndSubmit(["南瓜"], "晚餐");

    expect(await screen.findByText("查找失败")).toBeTruthy();
    expect(screen.getByText("服务器开小差了")).toBeTruthy();

    // A successful retry on the second call.
    byIngredientsMock.mockResolvedValueOnce({
      meals: {
        breakfast: null,
        lunch: null,
        dinner: {
          recipe_id: 9,
          name: "南瓜浓汤",
          texture: "泥",
          prep_min: 5,
          cook_min: 15,
          tags: [],
        },
        snack: null,
      },
      llm_explanation: null,
      missing: [],
    });

    fireEvent.click(screen.getByRole("button", { name: /重试/ }));
    expect(await screen.findByText("南瓜浓汤")).toBeTruthy();
    expect(byIngredientsMock).toHaveBeenCalledTimes(2);
  });

  it("renders 今日额度已用完 (distinct from 查找失败) on a 402, with no retry", async () => {
    // 402 = today's free quota spent. Distinct from a generic 查找失败: warm
    // tone, no retry (resets at 0:00), distinct copy. The parsed backend
    // `detail` (carrying the「明日 0:00 重置」nuance) is surfaced as the
    // subtext — parity with the today page's quota-exhausted state.
    byIngredientsMock.mockRejectedValueOnce(
      new ApiErrorMock(402, "今日 3 次免费推荐已用完,明日 0:00 重置"),
    );

    renderPage();

    await selectAndSubmit(["南瓜"], "晚餐");

    // The quota-exhausted heading surfaces, with the parsed backend message as
    // the subtext (not the old hardcoded「明日再试」).
    expect(await screen.findByText("今日额度已用完")).toBeTruthy();
    expect(
      screen.getByText("今日 3 次免费推荐已用完,明日 0:00 重置"),
    ).toBeTruthy();

    // Crucially: NO generic 查找失败 heading and NO retry button.
    expect(screen.queryByText("查找失败")).toBeNull();
    expect(screen.queryByRole("button", { name: /重试/ })).toBeNull();

    // The global indicator is pushed to 0 (exhausted) so the persistent chip
    // reflects it on every page.
    expect(setRemainingMock).toHaveBeenCalledWith(0);
  });

  it("allows free-text add of a custom ingredient not in the catalog", async () => {
    renderPage();
    await screen.findByText("蔬菜");

    // Type something not in the catalog — the add affordance surfaces.
    fireEvent.change(screen.getByLabelText("搜索食材"), {
      target: { value: "自家虾滑" },
    });
    const addBtn = await screen.findByRole("button", {
      name: /添加「自家虾滑」为自定义食材/,
    });
    fireEvent.click(addBtn);

    // The custom ingredient appears in the selected row (removable chip).
    expect(screen.getByText(/已选 1 样/)).toBeTruthy();
    expect(screen.getByLabelText("移除 自家虾滑")).toBeTruthy();

    // Selecting a meal + submit fires byIngredients with the custom name.
    fireEvent.click(screen.getByRole("radio", { name: "晚餐" }));
    byIngredientsMock.mockResolvedValueOnce({
      meals: {
        breakfast: null,
        lunch: null,
        dinner: {
          recipe_id: 11,
          name: "虾滑粥",
          texture: "细碎",
          prep_min: 8,
          cook_min: 18,
          tags: [],
        },
        snack: null,
      },
      llm_explanation: null,
      missing: [],
    });
    fireEvent.click(screen.getByRole("button", { name: /^找食谱/ }));

    await waitFor(() => expect(byIngredientsMock).toHaveBeenCalledTimes(1));
    expect(byIngredientsMock).toHaveBeenCalledWith(
      "dinner",
      expect.arrayContaining(["自家虾滑"]),
    );
  });

  it("toggles a catalog chip off when clicked twice (and submit gates accordingly)", async () => {
    renderPage();
    await screen.findByText("蔬菜");

    const chip = screen.getByRole("button", { name: "南瓜" });
    fireEvent.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "true");

    // Select a meal — submit is enabled.
    const lunch = screen.getByRole("radio", { name: "午餐" });
    fireEvent.click(lunch);
    const submit = screen.getByRole("button", { name: /^找食谱/ });
    expect(submit).not.toBeDisabled();

    // Toggle the ingredient back off — submit gates disabled again.
    fireEvent.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "false");
    expect(submit).toBeDisabled();
  });

  it("renders the catalog loading error with a retry that re-fetches ingredients", async () => {
    getIngredientsMock
      .mockReset()
      .mockRejectedValueOnce(new ApiErrorMock(500, "boom"))
      .mockResolvedValueOnce(CATALOG);

    renderPage();

    expect(await screen.findByText("加载食材列表失败")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /重试/ }));

    // After retry the catalog renders.
    expect(await screen.findByText("蔬菜")).toBeTruthy();
    expect(getIngredientsMock).toHaveBeenCalledTimes(2);
  });

  it("search narrows the catalog and shows the empty-search hint when nothing matches", async () => {
    renderPage();
    await screen.findByText("蔬菜");

    fireEvent.change(screen.getByLabelText("搜索食材"), {
      target: { value: "芒果" },
    });

    // No catalog chip matches — the empty-search hint surfaces.
    expect(
      await screen.findByText(/没有找到「芒果」相关的食材/),
    ).toBeTruthy();

    // Catalog chips are gone (filtered out).
    expect(screen.queryByRole("button", { name: "南瓜" })).toBeNull();
    // The custom-add affordance surfaces because「芒果」 isn't in the catalog.
    expect(
      screen.getByRole("button", { name: /添加「芒果」为自定义食材/ }),
    ).toBeTruthy();
  });

  it("does not surface the custom-add affordance for an exact catalog name", async () => {
    renderPage();
    await screen.findByText("蔬菜");

    fireEvent.change(screen.getByLabelText("搜索食材"), {
      target: { value: "南瓜" },
    });

    // The catalog chip is the discoverable affordance here — no add button.
    expect(
      screen.queryByRole("button", { name: /添加「南瓜」为自定义食材/ }),
    ).toBeNull();
  });
});
