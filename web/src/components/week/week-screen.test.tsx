import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/track", () => ({ track: vi.fn(), setTrackDeviceId: vi.fn() }));

import { AppStateProvider } from "@/lib/app-state";
import { localIsoDate } from "@/lib/domain/tracking";
import { batchQueue, freezerList, reheatHints } from "@/lib/domain/week";
import type { DayPlan, PlanPick } from "@/lib/domain/types";
import { BatchSession } from "./batch-session";
import { loadFreezer, loadWeekPlans, loadWeekShopping, saveFreezer } from "./week-store";
import { WeekScreen } from "./week-screen";

const KEY = "tinytable.state.v2";
const today = localIsoDate(new Date());
const NOW = new Date("2026-11-29T19:30:00"); // Sunday evening — the plan-the-week moment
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
      usage: null,
      trialStartedAt: null,
      rejected: null,
      ...over,
    }),
  );
}

function proEntitlement() {
  return { tier: "pro", since: today, plan: "yearly", expiresAt: "2099-01-01" };
}

/** /api/plan answers with a plan for whatever date was asked; everything else is ok. */
type PlanBody = { date?: string; slotFocus?: string | null };
function stubPlanApi(answer: (body: PlanBody) => DayPlan = (body) => planFor(body.date ?? today)) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (!String(input).includes("/api/plan")) return new Response(JSON.stringify({ ok: true }), { status: 200 });
    const body = JSON.parse(String(init?.body ?? "{}")) as PlanBody;
    await new Promise((r) => setTimeout(r, 25)); // a beat of network, so "Planning…" is observable
    const plan = answer(body);
    return new Response(JSON.stringify({ plan }), { status: 200, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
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
});

describe("WeekScreen", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it("Pro: plans all seven days lazily, one date at a time", async () => {
    seed({ entitlement: proEntitlement() });
    const fetchMock = stubPlanApi();
    renderWeek();
    expect(await screen.findByRole("heading", { level: 1, name: "This week" })).toBeInTheDocument();
    // one date at a time: the status line names the day being planned
    await waitFor(() => expect(screen.getByText(/Planning (Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)…/)).toBeInTheDocument(), { timeout: 3000 });
    await waitFor(() => expect(screen.getByText(/7 days set, 28 meals/)).toBeInTheDocument(), { timeout: 5000 });
    // the 7-day picker, Monday first, nothing locked
    expect(dayTabs().map((t) => t.getAttribute("data-date"))).toEqual(WEEK);
    expect(dayTabs().filter((t) => t.hasAttribute("data-locked"))).toHaveLength(0);
    expect(fetchMock.mock.calls.filter((c) => String(c[0]).includes("/api/plan"))).toHaveLength(7);
    // Sunday evening: Monday is selected and its meals are listed with swaps
    expect(dayTabs()[0]).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("list", { name: "Monday meals" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Swap lunch on Monday" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Re-plan week" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Share" })).toBeInTheDocument();
    // the consolidated shopping list with checkboxes, weekday tags
    expect(screen.getByRole("button", { name: /Copy list/ })).toBeInTheDocument();
    const potato = screen.getByRole("checkbox", { name: /sweet potato/i });
    expect(potato).not.toBeChecked();
    fireEvent.click(potato);
    expect(screen.getByRole("checkbox", { name: /sweet potato/i })).toBeChecked();
    expect(loadWeekShopping(WEEK[0])).toHaveLength(1);
    expect(screen.getAllByText("Every day").length).toBeGreaterThan(0);
  });

  it("switches the day from the picker, with arrow keys too", async () => {
    seed({ entitlement: proEntitlement() });
    stubPlanApi();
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
    seed({ entitlement: proEntitlement() });
    const fetchMock = stubPlanApi((body) =>
      body.slotFocus === "lunch" ? { ...planFor(body.date ?? today), meals: { lunch: pick("broccoli-beef-puree") } } : planFor(body.date ?? today),
    );
    renderWeek();
    await waitFor(() => expect(screen.getByText(/7 days set/)).toBeInTheDocument(), { timeout: 5000 });
    fireEvent.click(screen.getByRole("button", { name: "Swap lunch on Monday" }));
    await waitFor(() => expect(loadWeekPlans(WEEK[0])[WEEK[0]].meals.lunch?.recipeId).toBe("broccoli-beef-puree"));
    expect(loadWeekPlans(WEEK[0])[WEEK[1]].meals.lunch?.recipeId).toBe("cod-pea-leek-puree");
    const swapCall = fetchMock.mock.calls.find((c) => String(c[1]?.body ?? "").includes('"slotFocus":"lunch"'));
    expect(JSON.parse(String(swapCall?.[1]?.body)).excludeRecipeIds).toEqual(["cod-pea-leek-puree"]);
  });

  it("Free: Monday preview, six locked days and the paywall", async () => {
    seed(); // free entitlement
    stubPlanApi();
    renderWeek();
    await waitFor(() => expect(screen.getByRole("button", { name: "Swap lunch on Monday" })).toBeInTheDocument());
    // the rest of the week is a ghosted Pro preview with one unlock card
    expect(screen.getByRole("heading", { name: "The rest of the week" })).toBeInTheDocument();
    expect(screen.getByText(/Monday is your free preview/)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Unlock with Pro" })).toHaveLength(1);
    // the shopping list shows Monday's items, without weekday tags (only one day is planned)
    const row = screen.getByRole("checkbox", { name: /sweet potato/i }).closest("li");
    expect(row?.textContent).not.toMatch(/Mon|Every day/);
    expect(dayTabs().filter((t) => t.hasAttribute("data-locked"))).toHaveLength(6);
    expect(dayTabs()[1]).toHaveAccessibleName(/, Pro$/);
    expect(screen.queryByRole("button", { name: "Re-plan week" })).toBeNull();
    // a locked day shows its slots behind a lock, never a plan
    fireEvent.click(dayTabs()[3]);
    expect(await screen.findByRole("list", { name: "Thursday meals, available with Pro" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Swap .* on Thursday/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Unlock with Pro" }));
    expect(await screen.findByRole("dialog", { name: "TinyTable Pro" })).toBeInTheDocument();
  });

  it("Free, quota used: a composed state with one action, no empty list", async () => {
    seed();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "quota" }), { status: 402 })));
    renderWeek();
    expect(await screen.findByText("That’s today’s free plan")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "See Pro" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Unlock with Pro" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Shopping list" })).toBeNull();
  });

  it("turns travel mode on and off from the week", async () => {
    seed({ entitlement: proEntitlement() });
    stubPlanApi();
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
