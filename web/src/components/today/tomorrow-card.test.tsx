import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppStateProvider, useApp } from "@/lib/app-state";
import { TomorrowCard } from "./tomorrow-card";
import { track } from "@/lib/track";

vi.mock("@/lib/track", () => ({ track: vi.fn(), setTrackDeviceId: vi.fn(), flush: vi.fn() }));
import { localIsoDate } from "@/lib/domain/tracking";
import { missingForPlan, nextDay, prepHints } from "@/lib/domain/tomorrow";
import { RECIPES } from "@/data/recipes";
import type { DayPlan } from "@/lib/domain/types";

const KEY = "tinytable.state.v2";
// Dates are relative to the real clock: app-state promotes a "tomorrow"
// plan whose date has arrived, so a hard-coded date would break at midnight.
const today = localIsoDate(new Date());
const tomorrow = nextDay(today);
const NOW = new Date(today + "T20:30:00");

// Data-agnostic: the first library recipe for each slot, and the longest cook at dinner.
const pickFor = (slot: "breakfast" | "lunch" | "snack" | "dinner") =>
  slot === "dinner"
    ? [...RECIPES].sort((a, b) => b.prepMin + b.cookMin - (a.prepMin + a.cookMin))[0].id
    : (RECIPES.find((r) => r.mealSlots.includes(slot)) ?? RECIPES[0]).id;
const plan: DayPlan = {
  date: today,
  meals: {
    breakfast: { recipeId: pickFor("breakfast"), reason: "", safetyNotes: [], introducesAllergen: null },
    lunch: { recipeId: pickFor("lunch"), reason: "", safetyNotes: [], introducesAllergen: null },
    snack: { recipeId: pickFor("snack"), reason: "", safetyNotes: [], introducesAllergen: null },
    dinner: { recipeId: pickFor("dinner"), reason: "", safetyNotes: [], introducesAllergen: null },
  },
  summary: "",
  stageId: 2,
};
const tomorrowPlan: DayPlan = { ...plan, date: tomorrow };
// One food is "already in the pantry"; the rest of what tomorrow needs goes on the list.
const allMissing = missingForPlan(tomorrowPlan, []);
const PANTRY = allMissing[0].foodId;
const missing = missingForPlan(tomorrowPlan, [PANTRY]);

function seed(over: Record<string, unknown> = {}) {
  const logs = (["breakfast", "lunch", "snack", "dinner"] as const).map((s) => ({
    id: "l" + s, date: today, mealSlot: s, recipeId: null, foodIds: [], amount: "some" as const, reaction: false, createdAt: today + "T12:00:00.000Z",
  }));
  window.localStorage.setItem(KEY, JSON.stringify({
    version: 2, deviceId: "t",
    profile: { name: "Milo", birthDate: "2026-02-24", feedingApproach: "mixed", dietStyle: "none", allergenAvoid: [], dislikedFoodIds: [], likedFoodIds: [], units: "us" },
    onboardedAt: today, consentAcceptedAt: today, plan, history: [], logs, exposures: [],
    savedRecipeIds: [], pantryFoodIds: [PANTRY],
    rejected: null, praise: { dismissedOn: today, earned: [1] },
    tomorrowPlan, shopping: { date: tomorrow, checked: [] },
    ...over,
  }));
}

function Probe() {
  const { state } = useApp();
  return <div data-testid="probe">{JSON.stringify({ pantry: state.pantryFoodIds, checked: state.shopping?.checked })}</div>;
}

describe("TomorrowCard", () => {
  afterEach(() => {
    window.localStorage.clear();
    vi.mocked(track).mockClear();
  });

  it("shows tomorrow's meals and a shopping list of what the pantry lacks", async () => {
    seed();
    render(<AppStateProvider><TomorrowCard now={NOW} /><Probe /></AppStateProvider>);
    expect(await screen.findByText("Tomorrow's table")).toBeInTheDocument();
    const boxes = screen.getAllByRole("checkbox");
    expect(boxes).toHaveLength(missing.length);
    const names = boxes.map((b) => b.textContent ?? "");
    expect(names.some((n) => n.includes(missing[0].name))).toBe(true); // shopping item
    expect(names.some((n) => n.includes(allMissing[0].name + "for"))).toBe(false); // already in the pantry
    for (const h of prepHints(tomorrowPlan)) expect(screen.getAllByText(h.text, { exact: false }).length).toBeGreaterThan(0);
  });

  it("checks items and 'I've got them all' moves the list into the pantry", async () => {
    seed();
    render(<AppStateProvider><TomorrowCard now={NOW} /><Probe /></AppStateProvider>);
    const first = await screen.findByRole("checkbox", { name: new RegExp(missing[0].name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) });
    fireEvent.click(first);
    await waitFor(() => expect(screen.getByTestId("probe").textContent).toContain(`"checked":["${missing[0].foodId}"]`));
    fireEvent.click(screen.getByRole("button", { name: /got them all/i }));
    await waitFor(() => {
      const probe = screen.getByTestId("probe").textContent || "";
      expect(probe).toContain(`"pantry":["${PANTRY}"`);
      expect(probe).toContain(missing[0].foodId);
    });
  });

  it("is quiet before the evening even when the day is complete", () => {
    seed();
    render(<AppStateProvider><TomorrowCard now={new Date("2026-11-24T11:00:00")} /></AppStateProvider>);
    expect(screen.queryByTestId("tomorrow-card")).toBeNull();
  });

  it("plans tomorrow by itself on the device once the day is complete in the evening, and tracks it", async () => {
    seed({ tomorrowPlan: null, shopping: null });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<AppStateProvider><TomorrowCard now={NOW} /><Probe /></AppStateProvider>);
    expect(await screen.findByText("Tomorrow's table")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Tomorrow's meals" }).children.length).toBeGreaterThan(0);
    expect(track).toHaveBeenCalledWith("plan_generated", expect.objectContaining({ kind: "tomorrow" }));
    expect(fetchMock).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("copies the shopping list and tracks it", async () => {
    seed();
    Object.defineProperty(navigator, "clipboard", { value: { writeText: vi.fn().mockResolvedValue(undefined) }, configurable: true });
    render(<AppStateProvider><TomorrowCard now={NOW} /></AppStateProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "Copy list" }));
    await waitFor(() => expect(track).toHaveBeenCalledWith("shopping_copied", expect.objectContaining({ items: expect.any(Number) })));
  });
});

void localIsoDate;
