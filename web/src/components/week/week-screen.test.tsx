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

import { RECIPES } from "@/data/recipes";
import { AppStateProvider } from "@/lib/app-state";
import { localIsoDate } from "@/lib/domain/tracking";
import { batchChecklist, batchQueue, freezerList, reheatHints } from "@/lib/domain/week";
import type { DayPlan, PlanPick } from "@/lib/domain/types";
import { track } from "@/lib/track";
import { BatchSession } from "./batch-session";
import { loadFreezer, loadWeekPlans, loadWeekShopping, saveFreezer } from "./week-store";
import { rowsFor } from "./shopping-list";
import { WeekScreen } from "./week-screen";

const KEY = "tinytable.state.v2";
const today = localIsoDate(new Date());
const NOW = new Date("2026-11-29T19:30:00"); // Sunday evening: the plan-the-week moment
const WEEK = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"];

const pick = (recipeId: string): PlanPick => ({ recipeId, reason: "", safetyNotes: [], introducesAllergen: null });
// Real ids from the sourced library, so the test follows the data.
const idFor = (slot: "breakfast" | "lunch" | "snack" | "dinner", skip = 0) => RECIPES.filter((r) => r.mealSlots.includes(slot))[skip].id;
const B = idFor("breakfast");
const L = idFor("lunch");
const L2 = idFor("lunch", 1);
const S = idFor("snack");
const D = RECIPES.filter((r) => r.mealSlots.includes("dinner") && r.id !== L)[0].id;
const BATCH = RECIPES.filter((r) => (r.servingsPerBatch ?? 0) > 1 && (r.tags.includes("batch-cook") || r.tags.includes("freezer-friendly")));
const planFor = (date: string): DayPlan => ({
  date,
  meals: {
    breakfast: pick(B),
    lunch: pick(L),
    snack: pick(S),
    dinner: pick(D),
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
    return pick(L2);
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
    expect(screen.getByRole("button", { name: "Swap lunch on Monday" })).toHaveTextContent("Swap");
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
    const first = screen.getAllByRole("checkbox")[0];
    const name = first.getAttribute("aria-label")!;
    expect(first).not.toBeChecked();
    fireEvent.click(first);
    expect(screen.getByRole("checkbox", { name })).toBeChecked();
    expect(loadWeekShopping(WEEK[0])).toHaveLength(1);
    // one count chip per row instead of weekday strings
    expect(screen.getAllByText("used 7×").length).toBeGreaterThan(0);
    const panel = document.getElementById("week-shopping")!.closest("section")!;
    expect(panel.textContent).not.toMatch(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/);
    fireEvent.click(screen.getByRole("button", { name: /Copy list/ }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(expect.stringContaining("Milo's shopping for the week of")));
    expect(track).toHaveBeenCalledWith("shopping_copied", expect.objectContaining({ from: "week" }));
    delete (navigator as unknown as Record<string, unknown>).clipboard;
  });

  it("has no staples card; the day picker shows one status dot per day", async () => {
    seed();
    renderWeek();
    await waitFor(() => expect(screen.getByText(/7 days set/)).toBeInTheDocument(), { timeout: 5000 });
    expect(screen.queryByRole("heading", { name: "Staples" })).toBeNull();
    for (const tab of dayTabs()) {
      expect(tab).toHaveAccessibleName(/, 4 meals$/);
      expect(tab.querySelectorAll("span.rounded-full.h-2.w-2")).toHaveLength(1);
    }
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
    await waitFor(() => expect(loadWeekPlans(WEEK[0])[WEEK[0]].meals.lunch?.recipeId).toBe(L2));
    expect(planner.swap).toHaveBeenCalledWith(WEEK[0], "lunch", L);
    expect(loadWeekPlans(WEEK[0])[WEEK[1]].meals.lunch?.recipeId).toBe(L);
    expect(track).toHaveBeenCalledWith("meal_swapped", { slot: "lunch", from: "week" });
  });

  it("keeps the original and says so when there is no safe swap", async () => {
    seed();
    planner.swap.mockImplementation(async () => null);
    renderWeek();
    await waitFor(() => expect(screen.getByText(/7 days set/)).toBeInTheDocument(), { timeout: 5000 });
    fireEvent.click(screen.getByRole("button", { name: "Swap lunch on Monday" }));
    expect(await screen.findByText(/No safe swap for lunch on Monday/)).toBeInTheDocument();
    expect(loadWeekPlans(WEEK[0])[WEEK[0]].meals.lunch?.recipeId).toBe(L);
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

  it("keeps sick and away weeks behind one collapsed row", async () => {
    seed();
    renderWeek();
    const row = await screen.findByRole("button", { name: /A different week\?/ });
    expect(row).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("switch", { name: "Away week" })).toBeNull();
    fireEvent.click(row);
    const away = await screen.findByRole("switch", { name: "Away week" });
    expect(screen.getByRole("switch", { name: "Sick week" })).toHaveAttribute("aria-checked", "false");
    fireEvent.click(away);
    expect(await screen.findByText(/Travel mode is on/)).toBeInTheDocument();
    expect(track).toHaveBeenCalledWith("travel_mode_on");
    // one mode at a time: picking sick replaces travel
    fireEvent.click(screen.getByRole("switch", { name: "Sick week" }));
    await waitFor(() => expect(screen.getByRole("switch", { name: "Sick week" })).toHaveAttribute("aria-checked", "true"));
    expect(screen.getByRole("switch", { name: "Away week" })).toHaveAttribute("aria-checked", "false");
    fireEvent.click(screen.getByRole("switch", { name: "Sick week" }));
    await waitFor(() => expect(screen.getByRole("switch", { name: "Sick week" })).toHaveAttribute("aria-checked", "false"));
    expect(track).toHaveBeenCalledWith("sick_mode_off");
  });
});

describe("BatchSession", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  const [b1, b2] = BATCH;
  const monday: DayPlan = { ...planFor(WEEK[0]), meals: { dinner: pick(b1.id), lunch: pick(b2.id) } };

  it("opens a consolidated checklist, links each recipe and freezes portions", async () => {
    const queue = batchQueue([monday]);
    expect(queue.map((q) => q.recipeId).sort()).toEqual([b1.id, b2.id].sort());
    const checklist = batchChecklist(queue.map((q) => q.recipeId));
    const onFreeze = vi.fn();
    render(<BatchSession queue={queue} frozen={[]} hints={[]} onFreeze={onFreeze} />);
    expect(screen.getByText(/Two of this week’s recipes freeze well\./)).toBeInTheDocument();
    expect(screen.getByText("Cook once, eat all week.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Start batch session" }));
    expect(await screen.findByRole("dialog", { name: "Batch session" })).toBeInTheDocument();
    // one consolidated row per ingredient, amounts summed where units match
    expect(screen.getAllByRole("checkbox")).toHaveLength(checklist.length);
    expect(screen.getAllByText(checklist[0].display).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: /^Cook / })).toHaveLength(2);
    const box = screen.getByRole("checkbox", { name: checklist[0].name });
    fireEvent.click(box);
    expect(screen.getByRole("checkbox", { name: checklist[0].name })).toBeChecked();
    // portions stepper, then freeze
    const first = queue[0];
    fireEvent.click(screen.getAllByRole("button", { name: "Fewer portions" })[0]);
    fireEvent.click(screen.getAllByRole("button", { name: /^Froze \d+ portions?$/ })[0]);
    expect(onFreeze).toHaveBeenCalledWith(first.recipeId, first.servingsPerBatch - 1);
  });

  it("shows the freezer row with reheat hints", () => {
    saveFreezer({ [b1.id]: 3 });
    const freezer = { [b1.id]: 3 };
    render(
      <BatchSession queue={[]} frozen={freezerList(freezer)} hints={reheatHints(freezer, [monday])} onFreeze={vi.fn()} />,
    );
    expect(screen.getByRole("heading", { name: "Freezer" })).toBeInTheDocument();
    expect(screen.getByText("×3")).toBeInTheDocument();
    expect(screen.getByText(/Reheat\s+tonight instead of cooking/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open the recipe/ })).toHaveAttribute("href", "/cook/" + b1.id);
    expect(loadFreezer()).toEqual({ [b1.id]: 3 });
  });
});

describe("shopping rows", () => {
  const base = { slots: [], days: ["Mon", "Tue"], count: 2 } as const;
  it("splits a combined spice entry into one row per jar, each ticked on its own", () => {
    const rows = rowsFor({ ...base, slots: [], days: [...base.days], foodId: "mild-paprika", name: "Mild paprika / cumin", category: "herb_spice" });
    expect(rows.map((r) => [r.key, r.name, r.count])).toEqual([
      ["mild-paprika", "Mild paprika", 2],
      ["mild-paprika#2", "Cumin", 2],
    ]);
  });
  it("reads alternatives as 'or' and keeps a single row", () => {
    const rows = rowsFor({ ...base, slots: [], days: [...base.days], foodId: "peach", name: "Peach / nectarine", category: "fruit" });
    expect(rows.map((r) => r.name)).toEqual(["Peach or nectarine"]);
  });
});
