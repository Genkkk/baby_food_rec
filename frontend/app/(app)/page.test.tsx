import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import type { RecommendResponse } from "@/lib/types";

/**
 * Behavioral tests for the today page.
 *
 * `api.getToday` is mocked per-test so we can drive each branch of the page's
 * loading | error | ready state machine, plus the two empty cases (whole-day
 * empty vs. a single null slot). The meal grid + AI rationale render through
 * the real MealCard component, so these tests also cover the card's happy path.
 *
 * RTL's async `findBy*` queries are used throughout because the page loads on
 * mount — the spinner shows first, then the resolved/rejected state.
 */

// `ApiError` is referenced (instanceof) by the page's error mapper, so the mock
// must expose a compatible class. The mock `api.getToday` is hoisted so the
// factory can close over it.
const { getTodayMock, ApiErrorMock } = vi.hoisted(() => {
  class ApiErrorMock extends Error {
    constructor(
      public status: number,
      message: string,
    ) {
      super(message);
      this.name = "ApiError";
    }
  }
  return { getTodayMock: vi.fn(), ApiErrorMock };
});

vi.mock("@/lib/api", () => ({
  api: { getToday: getTodayMock },
  ApiError: ApiErrorMock,
}));

import TodayPage from "./page";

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
};

/** All-four-null response — drives the whole-day empty state. */
const ALL_NULL: RecommendResponse = {
  meals: { breakfast: null, lunch: null, dinner: null, snack: null },
  llm_explanation: null,
};

describe("TodayPage", () => {
  beforeEach(() => {
    getTodayMock.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders each meal name and the AI explanation when the plan resolves", async () => {
    getTodayMock.mockResolvedValue(FIXTURE);

    render(<TodayPage />);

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

  it("shows 加载失败 + a retry button, and retry re-fetches successfully", async () => {
    // First call rejects, second resolves — simulating a transient failure.
    getTodayMock
      .mockRejectedValueOnce(new ApiErrorMock(500, "服务器开小差了"))
      .mockResolvedValueOnce(FIXTURE);

    render(<TodayPage />);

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

  it("renders the whole-day empty state when every meal slot is null", async () => {
    getTodayMock.mockResolvedValue(ALL_NULL);

    render(<TodayPage />);

    // Page-level empty copy (distinct from a single null slot's copy).
    expect(await screen.findByText("暂无推荐,稍后再试")).toBeTruthy();

    // No meal labels and no AI-rationale heading leak into the empty state.
    expect(screen.queryByText("早餐")).toBeNull();
    expect(screen.queryByText("AI 搭配理由")).toBeNull();
  });

  it("renders a per-card placeholder for a single null slot without blocking others", async () => {
    // Dinner is missing; the other three + the explanation are present.
    const partial: RecommendResponse = {
      meals: { ...FIXTURE.meals, dinner: null },
      llm_explanation: "今天的晚餐暂未生成,其余照常。",
    };
    getTodayMock.mockResolvedValue(partial);

    render(<TodayPage />);

    // The empty dinner slot shows its card-level placeholder copy.
    expect(await screen.findByText("今日暂无推荐")).toBeTruthy();
    // The other three meals still render.
    expect(screen.getByText("南瓜小米粥")).toBeTruthy();
    expect(screen.getByText("胡萝卜牛肉碎")).toBeTruthy();
    expect(screen.getByText("苹果泥")).toBeTruthy();
    // The dinner recipe name is NOT present.
    expect(screen.queryByText("西兰花蛋黄羹")).toBeNull();
    // The page-level empty copy is NOT shown (only a single slot is empty).
    expect(screen.queryByText("暂无推荐,稍后再试")).toBeNull();
  });

  it("omits the AI-rationale block gracefully when explanation is null", async () => {
    getTodayMock.mockResolvedValue({
      meals: FIXTURE.meals,
      llm_explanation: null,
    });

    render(<TodayPage />);

    // Meals still render.
    expect(await screen.findByText("南瓜小米粥")).toBeTruthy();
    // But the rationale block is gone — no heading, no block.
    await waitFor(() => {
      expect(screen.queryByText("AI 搭配理由")).toBeNull();
    });
  });
});
