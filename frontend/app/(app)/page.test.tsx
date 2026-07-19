import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { ReactElement } from "react";

import { ToastProvider } from "@/lib/toast";
import type { RecommendResponse } from "@/lib/types";

/**
 * Behavioral tests for the today page.
 *
 * `api.getToday` / `api.swap` / `api.feedback` are mocked per-test so we can
 * drive each branch of the page's loading | error | ready state machine, the
 * two empty cases (whole-day empty vs. a single null slot), and the P5b Task 5
 * interactions (换一个 swap + 反馈 sheet → 已记录). The meal grid + AI rationale
 * render through the real MealCard / FeedbackSheet components, so these tests
 * also cover their happy + error paths.
 *
 * RTL's async `findBy*` queries are used throughout because the page loads on
 * mount — the spinner shows first, then the resolved/rejected state. The toast
 * layer is provided by wrapping `<TodayPage />` in `<ToastProvider>` (mirrors
 * production, where the app shell layout supplies it).
 */

// `ApiError` is referenced (instanceof) by the page's error mapper, so the mock
// must expose a compatible class. The api method mocks are hoisted so the
// factory can close over them.
const {
  getTodayMock,
  regenerateTodayMock,
  swapMock,
  feedbackMock,
  setRemainingMock,
  babyMock,
  ApiErrorMock,
} = vi.hoisted(() => {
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
    getTodayMock: vi.fn(),
    regenerateTodayMock: vi.fn(),
    swapMock: vi.fn(),
    feedbackMock: vi.fn(),
    // The page now syncs the GLOBAL quota indicator via `useQuota().setRemaining`
    // after each metered call (journey-UX Task 3). The chip itself moved to the
    // layout's TopHeader/BottomNav, so this test only needs to assert the sync
    // wiring — capture `setRemaining` calls with a mock.
    setRemainingMock: vi.fn(),
    // TodayPage reads `baby.age_months` from the shared BabyContext to branch
    // <NoMealsToday>'s heading on age (spec §3.4). Hold the baby in a mutable
    // ref so individual tests can set the age (default 2mo = the out-of-range
    // journey case that triggers the all-null response).
    babyMock: { baby: { age_months: 2 } as { age_months: number } | null },
    ApiErrorMock,
  };
});

vi.mock("@/lib/api", () => ({
  api: {
    getToday: getTodayMock,
    regenerateToday: regenerateTodayMock,
    swap: swapMock,
    feedback: feedbackMock,
  },
  ApiError: ApiErrorMock,
}));

// Quota indicator is global now (TopHeader/BottomNav read MembershipProvider).
// TodayPage still calls `useMembership()` to sync after getToday/swap, so stub
// the context with the captured setRemaining mock. The membership-specific
// fields (tier/isVip/expiresAt/dailyQuota/plans) are filled with sane free-
// tier defaults — TodayPage itself doesn't read them, but the hook contract
// requires them to be present.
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

// TodayPage reads `baby.age_months` via useBabyCtx to branch <NoMealsToday>.
// The mutable `babyMock` ref lets per-tests set the age (default 2 months).
vi.mock("@/lib/baby-context", () => ({
  useBabyCtx: () => ({ baby: babyMock.baby }),
}));

import TodayPage from "./page";

/** Render the page inside the toast provider it needs in production. */
function renderToday(node: ReactElement = <TodayPage />) {
  return render(<ToastProvider>{node}</ToastProvider>);
}

const FIXTURE: RecommendResponse = {
  meals: {
    breakfast: {
      recipe_id: 1,
      name: "南瓜小米粥",
      texture: "泥糊状",
      prep_min: 5,
      cook_min: 20,
      tags: ["补铁", "易消化"],
    },
    lunch: {
      recipe_id: 2,
      name: "胡萝卜牛肉碎",
      texture: "碎末",
      prep_min: 10,
      cook_min: 25,
      tags: ["高蛋白"],
    },
    dinner: {
      recipe_id: 3,
      name: "西兰花蛋黄羹",
      texture: "细碎",
      prep_min: 8,
      cook_min: 15,
      tags: ["补脑", "低敏"],
    },
    snack: {
      recipe_id: 4,
      name: "苹果泥",
      texture: "泥",
      prep_min: 3,
      cook_min: 0,
      tags: ["维生素C"],
    },
  },
  llm_explanation: "今日搭配兼顾铁与蛋白,午晚餐互补,加餐补充维生素C。",
  remaining_free_calls: 2,
};

/**
 * All-four-null response — drives the honest <NoMealsToday> block. Mirrors the
 * real 2-month-old backend response: every meal null + a real LLM explanation
 * (which the old EmptyState early-return used to discard).
 */
const ALL_NULL_EXPLANATION =
  "2月龄宝宝尚未添加辅食,仅以母乳或配方奶为主,无需安排三餐和加餐。";
const ALL_NULL: RecommendResponse = {
  meals: { breakfast: null, lunch: null, dinner: null, snack: null },
  llm_explanation: ALL_NULL_EXPLANATION,
  remaining_free_calls: 2,
};

/**
 * Regenerate-response — a completely fresh set of meals + a new explanation.
 * Used to assert the 「重新搭配」 button swaps the whole day in place. Every
 * recipe_id + name differs from FIXTURE so we can assert the old day is gone.
 */
const REGENERATED: RecommendResponse = {
  meals: {
    breakfast: {
      recipe_id: 101,
      name: "新搭配·燕麦水果碗",
      texture: "泥糊状",
      prep_min: 5,
      cook_min: 10,
      tags: ["新"],
    },
    lunch: {
      recipe_id: 102,
      name: "新搭配·鸡肉蔬菜泥",
      texture: "细碎",
      prep_min: 10,
      cook_min: 20,
      tags: ["高蛋白"],
    },
    dinner: {
      recipe_id: 103,
      name: "新搭配·鳕鱼胡萝卜",
      texture: "碎末",
      prep_min: 8,
      cook_min: 15,
      tags: ["DHA"],
    },
    snack: {
      recipe_id: 104,
      name: "新搭配·梨泥",
      texture: "泥",
      prep_min: 3,
      cook_min: 0,
      tags: ["维生素"],
    },
  },
  llm_explanation: "已为你重新搭配今日辅食,营养依旧均衡。",
  remaining_free_calls: 1,
};

describe("TodayPage", () => {
  beforeEach(() => {
    getTodayMock.mockReset();
    regenerateTodayMock.mockReset();
    swapMock.mockReset();
    feedbackMock.mockReset();
    setRemainingMock.mockReset();
    // Default baby = 2 months (the out-of-range journey case whose /today
    // response is all-null). Tests that need a different age reassign this.
    babyMock.baby = { age_months: 2 };
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders each meal name and the AI explanation when the plan resolves", async () => {
    getTodayMock.mockResolvedValue(FIXTURE);

    renderToday();

    // Every meal name surfaces (findBy* waits past the loading spinner).
    for (const name of [
      "南瓜小米粥",
      "胡萝卜牛肉碎",
      "西兰花蛋黄羹",
      "苹果泥",
    ]) {
      expect(await screen.findByText(name)).toBeTruthy();
    }

    // The four meal labels are present.
    for (const label of ["早餐", "午餐", "晚餐", "加餐"]) {
      expect(screen.getByText(label)).toBeTruthy();
    }

    // The AI explanation renders verbatim.
    expect(
      screen.getByText(FIXTURE.llm_explanation!),
    ).toBeTruthy();
    // And its heading.
    expect(screen.getByText("AI 搭配理由")).toBeTruthy();
  });

  it("syncs the global quota indicator with remaining_free_calls after a successful load", async () => {
    getTodayMock.mockResolvedValue({ ...FIXTURE, remaining_free_calls: 2 });

    renderToday();

    // The page no longer renders the chip itself (it's global now, in the
    // layout's TopHeader/BottomNav), but it MUST push the authoritative
    // post-call count into the shared QuotaProvider so those indicators update.
    expect(await screen.findByText("南瓜小米粥")).toBeTruthy();
    await waitFor(() =>
      expect(setRemainingMock).toHaveBeenCalledWith(2),
    );
  });

  it("shows 加载失败 + a retry button, and retry re-fetches successfully", async () => {
    // First call rejects, second resolves — simulating a transient failure.
    getTodayMock
      .mockRejectedValueOnce(new ApiErrorMock(500, "服务器开小差了"))
      .mockResolvedValueOnce(FIXTURE);

    renderToday();

    // Error state surfaces with the parsed message + retry affordance.
    expect(await screen.findByText("加载失败")).toBeTruthy();
    expect(screen.getByText("服务器开小差了")).toBeTruthy();
    const retry = screen.getByRole("button", { name: /重试/ });

    // One failed call so far.
    expect(getTodayMock).toHaveBeenCalledTimes(1);

    // Retry → second call resolves → a meal name appears.
    fireEvent.click(retry);
    expect(await screen.findByText("南瓜小米粥")).toBeTruthy();
    expect(getTodayMock).toHaveBeenCalledTimes(2);
  });

  it("shows 还没给宝宝建档 + 去建档 link (instead of generic 加载失败) on a 404", async () => {
    // No-baby: backend returns 404. The layout gate normally catches this first,
    // but today must also handle it (double-safety) so a stale gate never leaves
    // the user on a generic error state.
    getTodayMock.mockRejectedValueOnce(
      new ApiErrorMock(404, "No baby found"),
    );

    renderToday();

    // The no-baby state surfaces with its distinct copy + a link to /profile.
    expect(await screen.findByText("还没给宝宝建档")).toBeTruthy();
    const cta = screen.getByRole("link", { name: "去建档" });
    expect(cta).toHaveAttribute("href", "/profile");

    // Crucially: the generic 加载失败 state is NOT shown for a 404.
    expect(screen.queryByText("加载失败")).toBeNull();
    expect(screen.queryByRole("button", { name: /重试/ })).toBeNull();
  });

  it("shows 今日免费额度已用完 + NO retry button on a 402 (quota exhausted)", async () => {
    // 402 = today's free quota spent. Distinct from a generic error: no retry
    // (retrying won't help — quota resets at 0:00), warm tone.
    getTodayMock.mockRejectedValueOnce(
      new ApiErrorMock(
        402,
        "今日 3 次免费推荐已用完,明日 0:00 重置",
      ),
    );

    renderToday();

    // The quota-exhausted heading surfaces.
    expect(await screen.findByText("今日免费额度已用完")).toBeTruthy();
    // The backend's parsed message surfaces verbatim.
    expect(
      screen.getByText(/今日 3 次免费推荐已用完/),
    ).toBeTruthy();

    // Crucially: NO retry button (retrying won't help) and NO generic 加载失败.
    expect(screen.queryByRole("button", { name: /重试/ })).toBeNull();
    expect(screen.queryByText("加载失败")).toBeNull();

    // The global indicator is also pushed to 0 so the persistent chip reflects
    // exhaustion on every page (journey-UX Task 3 sync wiring).
    expect(setRemainingMock).toHaveBeenCalledWith(0);
  });

  it("renders the honest <NoMealsToday> block (with LLM explanation + hero) when every meal is null for a <6mo baby", async () => {
    getTodayMock.mockResolvedValue(ALL_NULL);
    babyMock.baby = { age_months: 2 };

    renderToday();

    // <NoMealsToday> age-branched heading (spec §3.4: <6mo branch).
    expect(
      await screen.findByText("宝宝还小,满 6 个月再开始添加辅食哦"),
    ).toBeTruthy();
    // The LLM explanation (the real per-baby reason) is surfaced as the
    // NoMealsToday body instead of being discarded by the old early-return.
    // It appears ONCE — the hero's AI-rationale inset is hidden in the
    // all-null case so it isn't shown twice.
    expect(screen.getByText(ALL_NULL_EXPLANATION)).toBeTruthy();

    // Hero still renders (date + title) so the page doesn't read as blank.
    expect(screen.getByText("今天给宝宝吃点什么？")).toBeTruthy();
    // The hero AI-rationale inset is hidden in the all-null case (the
    // explanation lives in NoMealsToday), so its heading is absent.
    expect(screen.queryByText("AI 搭配理由")).toBeNull();

    // Crucially: the OLD misleading empty copy is gone — no 「晚点再来看看」 /
    // 「还没准备好」 anywhere.
    expect(screen.queryByText("暂无推荐,稍后再试")).toBeNull();
    expect(screen.queryByText(/晚点再来看看/)).toBeNull();
    expect(screen.queryByText(/还没准备好/)).toBeNull();

    // No meal labels leak in (no 4 empty cards rendered).
    expect(screen.queryByText("早餐")).toBeNull();
    expect(screen.queryByText("今日餐次")).toBeNull();
  });

  it("renders the >24mo heading for an older baby when every meal is null", async () => {
    getTodayMock.mockResolvedValue(ALL_NULL);
    babyMock.baby = { age_months: 30 };

    renderToday();

    expect(
      await screen.findByText("宝宝已超过辅食推荐月龄(6-24 月)"),
    ).toBeTruthy();
    // The misleading old copy is still absent.
    expect(screen.queryByText(/晚点再来看看/)).toBeNull();
  });

  it("renders the >24mo edit-birth-date出路 link (→ /profile) for an older baby", async () => {
    // The >24 branch gets an actionable出路: a link to /profile so a mis-entered
    // birth date can be corrected (Task 1 makes the edit actually refresh the
    // plan). The <6 branch has no such出路 (age is real, just too young).
    getTodayMock.mockResolvedValue(ALL_NULL);
    babyMock.baby = { age_months: 30 };

    renderToday();

    const hint = await screen.findByRole("link", {
      name: /若月龄填写有误.*修改出生日期/,
    });
    expect(hint).toHaveAttribute("href", "/profile");
  });

  it("does NOT render the edit-birth-date出路 for a <6mo baby (age is real, not a typo)", async () => {
    getTodayMock.mockResolvedValue(ALL_NULL);
    babyMock.baby = { age_months: 2 };

    renderToday();

    await screen.findByText("宝宝还小,满 6 个月再开始添加辅食哦");
    expect(
      screen.queryByRole("link", { name: /若月龄填写有误/ }),
    ).toBeNull();
  });

  it("renders a per-card placeholder for a single null slot without blocking others", async () => {
    // Dinner is missing; the other three + the explanation are present.
    const partial: RecommendResponse = {
      meals: { ...FIXTURE.meals, dinner: null },
      llm_explanation: "今天的晚餐暂未生成,其余照常。",
    };
    getTodayMock.mockResolvedValue(partial);

    renderToday();

    // The empty dinner slot shows its honest card-level placeholder copy.
    expect(await screen.findByText("该餐暂无可搭配食谱")).toBeTruthy();
    // The other three meals still render.
    expect(screen.getByText("南瓜小米粥")).toBeTruthy();
    expect(screen.getByText("胡萝卜牛肉碎")).toBeTruthy();
    expect(screen.getByText("苹果泥")).toBeTruthy();
    // The dinner recipe name is NOT present.
    expect(screen.queryByText("西兰花蛋黄羹")).toBeNull();
    // The page-level NoMealsToday block is NOT shown (only a single slot empty).
    expect(
      screen.queryByText("宝宝还小,满 6 个月再开始添加辅食哦"),
    ).toBeNull();
  });

  it("omits the AI-rationale block gracefully when explanation is null", async () => {
    getTodayMock.mockResolvedValue({
      meals: FIXTURE.meals,
      llm_explanation: null,
    });

    renderToday();

    // Meals still render.
    expect(await screen.findByText("南瓜小米粥")).toBeTruthy();
    // But the rationale block is gone — no heading, no block.
    await waitFor(() => {
      expect(screen.queryByText("AI 搭配理由")).toBeNull();
    });
  });

  // ── 换一个 (swap) ───────────────────────────────────────────────────────

  it("swaps a meal in place when 换一个 resolves, refreshing the card + explanation", async () => {
    getTodayMock.mockResolvedValue(FIXTURE);

    // The swap response replaces the requested meal with a fresh pick and
    // returns a refreshed plan-level explanation.
    const SWAPPED_BREAKFAST = "新搭配·藜麦蔬菜碗";
    swapMock.mockImplementation(async (meal: string) => ({
      meals: {
        ...FIXTURE.meals,
        [meal]: {
          recipe_id: 901,
          name: SWAPPED_BREAKFAST,
          texture: "细碎",
          prep_min: 8,
          cook_min: 18,
          tags: ["新"],
        },
      },
      llm_explanation: "已为早餐换一份新搭配,营养依旧均衡。",
    }));

    renderToday();

    // Breakfast card initially shows the fixture recipe.
    expect(await screen.findByText("南瓜小米粥")).toBeTruthy();

    // Tap that card's 换一个 (there are four; we click the first).
    const swapButtons = screen.getAllByRole("button", { name: /换一个/ });
    expect(swapButtons.length).toBe(4);
    fireEvent.click(swapButtons[0]);

    // The new recipe name surfaces, and the old one is gone from that card.
    expect(await screen.findByText(SWAPPED_BREAKFAST)).toBeTruthy();
    expect(screen.queryByText("南瓜小米粥")).toBeNull();

    // The plan-level explanation refreshed.
    expect(screen.getByText("已为早餐换一份新搭配,营养依旧均衡。")).toBeTruthy();

    // api.swap was called once with the breakfast slot + the old recipe_id.
    expect(swapMock).toHaveBeenCalledTimes(1);
    expect(swapMock.mock.calls[0][0]).toBe("breakfast");
    expect(swapMock.mock.calls[0][1]).toBe(1);

    // The 换一个 button is interactive again (no lingering "换一个中").
    await waitFor(() => {
      const labels = screen
        .getAllByRole("button", { name: /换一个/ })
        .map((b) => b.textContent);
      expect(labels.every((t) => t && !t.includes("中"))).toBe(true);
    });
  });

  it("surfaces a 换一个失败 toast and leaves the card unchanged when swap rejects", async () => {
    getTodayMock.mockResolvedValue(FIXTURE);
    swapMock.mockRejectedValueOnce(new ApiErrorMock(500, "服务异常"));

    renderToday();

    expect(await screen.findByText("南瓜小米粥")).toBeTruthy();

    fireEvent.click(screen.getAllByRole("button", { name: /换一个/ })[0]);

    // Error toast surfaces.
    expect(await screen.findByText("换一个失败,重试")).toBeTruthy();
    // Card unchanged — original recipe still present.
    expect(screen.getByText("南瓜小米粥")).toBeTruthy();
    // No transient swap name leaked in.
    expect(
      screen.queryByText("新搭配·藜麦蔬菜碗"),
    ).toBeNull();
  });

  it("surfaces the 402 quota toast (distinct copy) + leaves the card unchanged when swap 402s", async () => {
    getTodayMock.mockResolvedValue(FIXTURE);
    swapMock.mockRejectedValueOnce(
      new ApiErrorMock(402, "今日 3 次免费推荐已用完,明日 0:00 重置"),
    );

    renderToday();

    expect(await screen.findByText("南瓜小米粥")).toBeTruthy();

    fireEvent.click(screen.getAllByRole("button", { name: /换一个/ })[0]);

    // 402-specific toast copy (NOT the generic 换一个失败,重试).
    expect(await screen.findByText("今日额度已用完,明日再试")).toBeTruthy();
    // The generic swap-error toast is NOT shown.
    expect(screen.queryByText("换一个失败,重试")).toBeNull();
    // Card unchanged — original recipe still present.
    expect(screen.getByText("南瓜小米粥")).toBeTruthy();
  });

  // ── 反馈 (feedback sheet) ───────────────────────────────────────────────

  it("records feedback + toasts tried_new when api.feedback resolves", async () => {
    getTodayMock.mockResolvedValue(FIXTURE);
    feedbackMock.mockResolvedValueOnce({
      feedback_id: 7,
      tried_new: ["西兰花"],
      preferences_updated: true,
    });

    renderToday();

    expect(await screen.findByText("南瓜小米粥")).toBeTruthy();

    // Open the breakfast feedback sheet.
    fireEvent.click(screen.getAllByRole("button", { name: "反馈" })[0]);

    // The sheet appears, labeled with the recipe name.
    expect(await screen.findByRole("dialog", { name: /南瓜小米粥/ })).toBeTruthy();

    // Pick a status (required) — radiogroup role on the group.
    const statusGroup = screen.getByRole("radiogroup", { name: "吃了没" });
    fireEvent.click(
      within(statusGroup).getByRole("radio", { name: "吃了" }),
    );

    // Submit.
    fireEvent.click(screen.getByRole("button", { name: "提交" }));

    // tried_new toast surfaces.
    expect(await screen.findByText(/首次尝试.*西兰花/)).toBeTruthy();
    // The sheet closed.
    await waitFor(() => {
      expect(
        screen.queryByRole("dialog", { name: /南瓜小米粥/ }),
      ).toBeNull();
    });
    // The breakfast 反馈 button flipped to ✓ 已记录.
    expect(screen.getByRole("button", { name: "修改反馈" })).toBeTruthy();

    // api.feedback was called with the breakfast recipe_id + the chosen status.
    expect(feedbackMock).toHaveBeenCalledTimes(1);
    expect(feedbackMock.mock.calls[0][0]).toMatchObject({
      recipe_id: 1,
      status: "ate",
    });
  });

  it("keeps the sheet open + shows an error toast when api.feedback rejects", async () => {
    getTodayMock.mockResolvedValue(FIXTURE);
    feedbackMock.mockRejectedValueOnce(new ApiErrorMock(500, "服务异常"));

    renderToday();

    expect(await screen.findByText("南瓜小米粥")).toBeTruthy();

    fireEvent.click(screen.getAllByRole("button", { name: "反馈" })[0]);
    const sheet = await screen.findByRole("dialog", { name: /南瓜小米粥/ });

    // Choose status + submit.
    const statusGroup = screen.getByRole("radiogroup", { name: "吃了没" });
    fireEvent.click(within(statusGroup).getByRole("radio", { name: "吃了" }));
    fireEvent.click(within(sheet).getByRole("button", { name: "提交" }));

    // Error toast surfaces.
    expect(await screen.findByText("提交失败,重试")).toBeTruthy();
    // The sheet stays open (recipe name still labeled as a dialog).
    expect(
      screen.getByRole("dialog", { name: /南瓜小米粥/ }),
    ).toBeTruthy();
    // And the breakfast button has NOT flipped to 已记录.
    expect(screen.queryByRole("button", { name: "修改反馈" })).toBeNull();
  });

  // ── 重新搭配 (regenerate whole day) ──────────────────────────────────────

  it("renders the 重新搭配 button when the baby is in-range and meals exist", async () => {
    getTodayMock.mockResolvedValue(FIXTURE);
    babyMock.baby = { age_months: 8 };

    renderToday();

    expect(await screen.findByText("南瓜小米粥")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: /重新搭配/ }),
    ).toBeTruthy();
  });

  it("hides the 重新搭配 button for an out-of-range baby (regenerate is a no-op)", async () => {
    // Out-of-range (<6 / >24) with an all-null plan → the meals section (and
    // its header with the button) isn't rendered at all. The button is absent
    // because regenerate would return the same canned plan — a misleading no-op.
    getTodayMock.mockResolvedValue(ALL_NULL);
    babyMock.baby = { age_months: 2 };

    renderToday();

    await screen.findByText("宝宝还小,满 6 个月再开始添加辅食哦");
    expect(
      screen.queryByRole("button", { name: /重新搭配/ }),
    ).toBeNull();
  });

  it("regenerates the whole day in place when 重新搭配 resolves", async () => {
    getTodayMock.mockResolvedValue(FIXTURE);
    babyMock.baby = { age_months: 8 };
    regenerateTodayMock.mockResolvedValue(REGENERATED);

    renderToday();

    // Day starts with FIXTURE.
    expect(await screen.findByText("南瓜小米粥")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /重新搭配/ }));

    // Every meal name is replaced — old names gone, new names present.
    expect(await screen.findByText("新搭配·燕麦水果碗")).toBeTruthy();
    expect(screen.getByText("新搭配·鸡肉蔬菜泥")).toBeTruthy();
    expect(screen.getByText("新搭配·鳕鱼胡萝卜")).toBeTruthy();
    expect(screen.getByText("新搭配·梨泥")).toBeTruthy();
    expect(screen.queryByText("南瓜小米粥")).toBeNull();

    // The plan-level explanation refreshed.
    expect(
      screen.getByText("已为你重新搭配今日辅食,营养依旧均衡。"),
    ).toBeTruthy();

    // api.regenerateToday was called exactly once.
    expect(regenerateTodayMock).toHaveBeenCalledTimes(1);

    // The global quota indicator synced with the new remaining count.
    await waitFor(() =>
      expect(setRemainingMock).toHaveBeenCalledWith(1),
    );

    // The button is interactive again (no lingering 搭配中…).
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /重新搭配/ }),
      ).not.toBeDisabled();
    });
  });

  it("surfaces the 402 quota toast + leaves meals unchanged when regenerate 402s", async () => {
    getTodayMock.mockResolvedValue(FIXTURE);
    babyMock.baby = { age_months: 8 };
    regenerateTodayMock.mockRejectedValueOnce(
      new ApiErrorMock(402, "今日 3 次免费推荐已用完,明日 0:00 重置"),
    );

    renderToday();

    expect(await screen.findByText("南瓜小米粥")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /重新搭配/ }));

    // 402-specific toast copy.
    expect(await screen.findByText("今日额度已用完,明日再试")).toBeTruthy();
    // The generic regenerate-error toast is NOT shown.
    expect(screen.queryByText("重新搭配失败,重试")).toBeNull();
    // Meals unchanged — the original day is still on screen.
    expect(screen.getByText("南瓜小米粥")).toBeTruthy();
    expect(screen.queryByText("新搭配·燕麦水果碗")).toBeNull();
    // Global indicator pushed to 0.
    expect(setRemainingMock).toHaveBeenCalledWith(0);
  });

  it("surfaces a generic error toast when regenerate fails (non-402)", async () => {
    getTodayMock.mockResolvedValue(FIXTURE);
    babyMock.baby = { age_months: 8 };
    regenerateTodayMock.mockRejectedValueOnce(
      new ApiErrorMock(500, "服务异常"),
    );

    renderToday();

    expect(await screen.findByText("南瓜小米粥")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /重新搭配/ }));

    expect(await screen.findByText("重新搭配失败,重试")).toBeTruthy();
    // The 402-specific toast is NOT shown.
    expect(screen.queryByText("今日额度已用完,明日再试")).toBeNull();
    // Meals unchanged.
    expect(screen.getByText("南瓜小米粥")).toBeTruthy();
  });
});
