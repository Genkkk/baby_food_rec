import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/track", () => ({ track: vi.fn(), setTrackDeviceId: vi.fn() }));

// The screen is tested against a scripted planner (the rules engine itself is
// covered by the domain tests): every date gets planFor(date), a swap returns
// whatever `nextSwap` holds, each call takes a beat so "Planning…" is visible.
const planner = vi.hoisted(() => ({
  generate: vi.fn(),
  swap: vi.fn(),
  error: null as string | null,
}));
vi.mock("./week-planner", () => ({
  useWeekPlanner: () => ({
    generate: planner.generate,
    swap: planner.swap,
    busy: false,
    error: planner.error,
    clearErrors: vi.fn(),
  }),
}));

import { AppStateProvider } from "@/lib/app-state";
import { localIsoDate } from "@/lib/domain/tracking";
import { batchQueue, freezerList, reheatHints } from "@/lib/domain/week";
import type { DayPlan, PlanPick } from "@/lib/domain/types";
import { track } from "@/lib/track";
import { BatchSession } from "./batch-session";
import { loadFreezer, loadWeekPlans, loadWeekShopping, saveFreezer } from "./week-store";
import { WeekScreen } from "./week-screen";

const KEY = "tinytable.state.v2";
const today = localIsoDate(new Date());
const NOW = new Date("2026-11-29T19:30:00"); // Sunday evening: the plan-the-week moment
const WEEK = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"];

const pick = (recipeId: string): PlanPick => ({ recipeId, reason: "", safetyNotes: [], introducesAllergen: null });
const planFor = (date: string): DayPlan => ({
  date,
  meals: {
    breakfast: pick("peanut-oatmeal"),
    lunch: pick("cod-pea-leek-puree"),
    snack: pick("blueberry-yogurt-bowl"),
    dinner: pick("sweet-potato-puree"),
  },
  summary: "",
  stageId: 2,
});

const beat = () => new Promise((r) => setTimeout(r, 25));

function seed(over: Record<string, unknown> = {}) {
  window.localStorage.setItem(
    KEY,
    JSON.stringify({
      version: 2,
      deviceId: "t",
      profile: { name: "Milo", birthDate: "2026-02-24", feedingApproach: "mixed", dietStyle: "none", allergenAvoid: [], dislikedFoodIds: [], likedFoodIds: [], units: "us" },
      onboardedAt: today,
      consentAcceptedAt: today,
      plan: planFor(today),
      history: [],
      logs: [],
      exposures: [],
      savedRecipeIds: [],
      pantryFoodIds: [],
      rejected: null,
      ...over,
    }),
  );
}

function dayTabs() {
  return screen.getAllByRole("tab");
}

function renderWeek() {
  return render(
    <AppStateProvider>
      <WeekScreen now={NOW} />
    </AppStateProvider>,
  );
}

// jsdom has no matchMedia; the ds Sheet asks it whether to render as a dialog.
beforeEach(() => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((query: string) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
  planner.error = null;
  planner.generate.mockReset().mockImplementation(async (date: string) => {
    await beat();
    return planFor(date);
  });
  planner.swap.mockReset().mockImplementation(async () => {
    await beat();
    return pick("broccoli-beef-puree");
  });
  vi.mocked(track).mockClear();
});

describe("WeekScreen", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it("plans all seven days lazily, one date at a time, for everyone", async () => {
    seed();
    renderWeek();
    expect(await screen.findByRole("heading", { level: 1, name: "This week" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText(/Planning (Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)…/)).toBeInTheDocument(), { timeout: 3000 });
    await waitFor(() => expect(screen.getByText(/7 days set, 28 meals/)).toBeInTheDocument(), { timeout: 5000 });
    // one call per date, in week order, never two at once
    expect(planner.generate.mock.calls.map((c) => c[0])).toEqual(WEEK);
    // later days see the earlier ones as served, so the week varies
    expect(planner.generate.mock.calls[3][1]).toHaveLength(12);
    expect(Object.keys(loadWeekPlans(WEEK[0]))).toEqual(WEEK);
    expect(track).toHaveBeenCalledWith("plan_generated", { kind: "week", meals: 4 });
    expect(track).toHaveBeenCalledWith("week_planned", { days: 7 });
    // the 7-day picker, Monday first; Sunday evening selects Monday
    expect(dayTabs().map((t) => t.getAttribute("data-date"))).toEqual(WEEK);
    expect(dayTabs()[0]).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("list", { name: "Monday meals" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Swap lunch on Monday" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Re-plan week" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Share" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start batch session" })).toBeInTheDocument();
    // nothing is locked or sold
    expect(screen.queryByText(/\bPro\b|Unlock|upgrade|Pip/)).toBeNull();
  });

  it("checks shopping items off for the week and copies the list", async () => {
    seed();
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    renderWeek();
    await waitFor(() => expect(screen.getByText(/7 days set/)).toBeInTheDocument(), { timeout: 5000 });
    const potato = screen.getByRole("checkbox", { name: /sweet potato/i });
    expect(potato).not.toBeChecked();
    fireEvent.click(potato);
    expect(screen.getByRole("checkbox", { name: /sweet potato/i })).toBeChecked();
    expect(loadWeekShopping(WEEK[0])).toHaveLength(1);
    expect(screen.getAllByText("Every day").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: /Copy list/ }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(expect.stringContaining("Milo's shopping for the week of")));
    expect(track).toHaveBeenCalledWith("shopping_copied", expect.objectContaining({ from: "week" }));
    delete (navigator as unknown as Record<string, unknown>).clipboard;
  });

  it("staples toggle in and out of the pantry like chips", async () => {
    seed();
    renderWeek();
    await waitFor(() => expect(screen.getByText(/7 days set/)).toBeInTheDocument(), { timeout: 5000 });
    const chip = screen.getAllByRole("button", { name: / in pantry$/ })[0];
    expect(chip).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(chip);
    await waitFor(() => expect(screen.getByRole("button", { name: chip.getAttribute("aria-label")! })).toHaveAttribute("aria-pressed", "true"));
    fireEvent.click(screen.getByRole("button", { name: chip.getAttribute("aria-label")! }));
    await waitFor(() => expect(screen.getByRole("button", { name: chip.getAttribute("aria-label")! })).toHaveAttribute("aria-pressed", "false"));
  });

  it("switches the day from the picker, with arrow keys too", async () => {
    seed();
    renderWeek();
    await waitFor(() => expect(screen.getByText(/7 days set/)).toBeInTheDocument(), { timeout: 5000 });
    fireEvent.click(dayTabs()[2]);
    expect(dayTabs()[2]).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByRole("button", { name: "Swap dinner on Wednesday" })).toBeInTheDocument();
    fireEvent.keyDown(dayTabs()[2], { key: "ArrowRight" });
    expect(dayTabs()[3]).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByRole("button", { name: "Swap dinner on Thursday" })).toBeInTheDocument();
  });

  it("swaps one meal on one day and keeps the rest of the week", async () => {
    seed();
    renderWeek();
    await waitFor(() => expect(screen.getByText(/7 days set/)).toBeInTheDocument(), { timeout: 5000 });
    fireEvent.click(screen.getByRole("button", { name: "Swap lunch on Monday" }));
    await waitFor(() => expect(loadWeekPlans(WEEK[0])[WEEK[0]].meals.lunch?.recipeId).toBe("broccoli-beef-puree"));
    expect(planner.swap).toHaveBeenCalledWith(WEEK[0], "lunch", "cod-pea-leek-puree");
    expect(loadWeekPlans(WEEK[0])[WEEK[1]].meals.lunch?.recipeId).toBe("cod-pea-leek-puree");
    expect(track).toHaveBeenCalledWith("meal_swapped", { slot: "lunch", from: "week" });
  });

  it("keeps the original and says so when there is no safe swap", async () => {
    seed();
    planner.swap.mockImplementation(async () => null);
    renderWeek();
    await waitFor(() => expect(screen.getByText(/7 days set/)).toBeInTheDocument(), { timeout: 5000 });
    fireEvent.click(screen.getByRole("button", { name: "Swap lunch on Monday" }));
    expect(await screen.findByText(/No safe swap for lunch on Monday/)).toBeInTheDocument();
    expect(loadWeekPlans(WEEK[0])[WEEK[0]].meals.lunch?.recipeId).toBe("cod-pea-leek-puree");
  });

  it("re-plans the whole week", async () => {
    seed();
    renderWeek();
    await waitFor(() => expect(screen.getByText(/7 days set/)).toBeInTheDocument(), { timeout: 5000 });
    planner.generate.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Re-plan week" }));
    await waitFor(() => expect(screen.getByText(/7 days set/)).toBeInTheDocument(), { timeout: 5000 });
    await waitFor(() => expect(planner.generate).toHaveBeenCalledTimes(7));
  });

  it("shows a composed error state with one action when a day can't plan", async () => {
    seed();
    planner.error = "That day couldn't be planned.";
    renderWeek();
    expect(await screen.findByText("Monday didn’t plan yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(planner.generate).not.toHaveBeenCalled();
  });

  it("turns travel mode on and off from the week", async () => {
    seed();
    renderWeek();
    const toggle = await screen.findByRole("switch", { name: "Travel mode" });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    fireEvent.click(toggle);
    expect(await screen.findByText(/Travel mode is on/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("switch", { name: "Travel mode" }));
    await waitFor(() => expect(screen.getByRole("switch", { name: "Travel mode" })).toHaveAttribute("aria-checked", "false"));
    expect(screen.queryByText(/Travel mode is on/)).toBeNull();
  });
});

describe("BatchSession", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  const monday: DayPlan = { ...planFor(WEEK[0]), meals: { dinner: pick("sweet-potato-puree"), lunch: pick("broccoli-beef-puree") } };

  it("opens a consolidated checklist, links each recipe and freezes portions", async () => {
    const queue = batchQueue([monday]);
    expect(queue.map((q) => q.recipeId).sort()).toEqual(["broccoli-beef-puree", "sweet-potato-puree"]);
    const onFreeze = vi.fn();
    render(<BatchSession queue={queue} frozen={[]} hints={[]} onFreeze={onFreeze} />);
    fireEvent.click(screen.getByRole("button", { name: "Start batch session" }));
    expect(await screen.findByRole("dialog", { name: "Batch session" })).toBeInTheDocument();
    expect(screen.getByText("1 1/2 tsp")).toBeInTheDocument(); // olive oil, summed across both recipes
    expect(screen.getAllByRole("link", { name: /^Cook / })).toHaveLength(2);
    // the consolidated checklist ticks off
    const oil = screen.getByRole("checkbox", { name: /olive oil/i });
    fireEvent.click(oil);
    expect(screen.getByRole("checkbox", { name: /olive oil/i })).toBeChecked();
    // portions stepper, then freeze
    const first = queue[0];
    fireEvent.click(screen.getAllByRole("button", { name: "Fewer portions" })[0]);
    fireEvent.click(screen.getByRole("button", { name: "Froze " + (first.servingsPerBatch - 1) + " portions" }));
    expect(onFreeze).toHaveBeenCalledWith(first.recipeId, first.servingsPerBatch - 1);
  });

  it("shows the freezer row with reheat hints", () => {
    saveFreezer({ "sweet-potato-puree": 3 });
    const freezer = { "sweet-potato-puree": 3 };
    render(
      <BatchSession queue={[]} frozen={freezerList(freezer)} hints={reheatHints(freezer, [monday])} onFreeze={vi.fn()} />,
    );
    expect(screen.getByRole("heading", { name: "Freezer" })).toBeInTheDocument();
    expect(screen.getByText("×3")).toBeInTheDocument();
    expect(screen.getByText(/Reheat\s+tonight instead of cooking/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open the recipe/ })).toHaveAttribute("href", "/cook/sweet-potato-puree");
    expect(loadFreezer()).toEqual({ "sweet-potato-puree": 3 });
  });
});
