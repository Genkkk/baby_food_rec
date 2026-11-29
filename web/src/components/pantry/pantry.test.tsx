import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { push, generate, trackSpy } = vi.hoisted(() => ({ push: vi.fn(), generate: vi.fn(), trackSpy: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: vi.fn() }) }));
vi.mock("@/lib/track", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/track")>()), track: trackSpy }));
// The planner is core's; the pantry only asks it for a day and moves on to Today.
vi.mock("@/lib/use-planner", () => ({ usePlanner: () => ({ generate, loading: false }) }));

import { PantryScreen } from "./pantry-screen";
import { matchPantry } from "./pantry-match";
import { installStorageStub } from "@/components/explore/test-storage";
import { AppStateProvider, initialState, useApp } from "@/lib/app-state";
import { localIsoDate } from "@/lib/domain/tracking";
import type { BabyProfile, DayPlan } from "@/lib/domain/types";

/**
 * Pantry: cook from what you have (engine-gated matches), the free pantry
 * planner, the shopping gap for today's plan, and ticking foods on hand.
 */

if (!window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

const NOW = new Date(2026, 10, 24, 9, 0, 0);

const profile: BabyProfile = {
  name: "Milo",
  birthDate: "2026-03-24", // 8 months
  feedingApproach: "mixed",
  dietStyle: "none",
  allergenAvoid: [],
  dislikedFoodIds: [],
  likedFoodIds: [],
  units: "us",
};

const ctx = { ageMonths: 8, profile: { allergenAvoid: [] }, exposures: [] };

function Probe() {
  const { state } = useApp();
  return <output data-testid="probe">{JSON.stringify(state.pantryFoodIds)}</output>;
}

function mount(extra: Record<string, unknown> = {}) {
  window.localStorage.setItem("tinytable.state.v2", JSON.stringify({ ...initialState(), profile, ...extra }));
  return render(
    <AppStateProvider>
      <PantryScreen />
      <Probe />
    </AppStateProvider>,
  );
}

const pantry = () => JSON.parse(screen.getByTestId("probe").textContent ?? "[]") as string[];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  installStorageStub();
  push.mockClear();
  generate.mockReset();
  trackSpy.mockClear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("matchPantry", () => {
  it("finds recipes fully on hand first, then one item away", () => {
    const m = matchPantry(["sweet-potato", "olive-oil"], profile, ctx);
    expect(m[0].recipe.id).toBe("sweet-potato-puree");
    expect(m[0].missing).toEqual([]);
    expect(m.every((x) => x.missing.length <= 1)).toBe(true);
  });

  it("returns nothing for an empty pantry", () => {
    expect(matchPantry([], profile, ctx)).toEqual([]);
  });

  it("drops recipes the engine blocks for this baby", () => {
    const have = ["salmon", "pasta-small", "olive-oil", "yogurt-whole", "basil"];
    expect(matchPantry(have, profile, null).some((x) => x.recipe.id === "salmon-pasta-toddler")).toBe(true);
    const m = matchPantry(have, profile, ctx);
    expect(m.some((x) => x.recipe.id === "salmon-pasta-toddler")).toBe(false);
  });
});

describe("PantryScreen", () => {
  it("shows what you can cook right now from what's on hand", () => {
    mount({ pantryFoodIds: ["sweet-potato", "olive-oil"] });
    const list = screen.getByRole("list", { name: "Recipes you can make" });
    const row = within(list).getByRole("link", { name: /roasted sweet potato purée/i });
    expect(row).toHaveAttribute("href", "/recipes/sweet-potato-puree");
    expect(within(row).getByText("Ready now")).toBeInTheDocument();
  });

  it("ticks a food on and off the pantry", () => {
    mount();
    fireEvent.change(screen.getByLabelText("Search foods"), { target: { value: "banana" } });
    const tile = screen.getByRole("checkbox", { name: /^banana$/i });
    expect(tile).toHaveAttribute("aria-checked", "false");
    fireEvent.click(tile);
    expect(pantry()).toContain("banana");
    expect(screen.getByRole("checkbox", { name: /^banana$/i })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(screen.getByRole("checkbox", { name: /^banana$/i }));
    expect(pantry()).not.toContain("banana");
  });

  it("plans today from the pantry for everyone, counts it, then opens Today", async () => {
    generate.mockResolvedValue({ date: "2026-11-24", meals: {}, summary: "", stageId: 2 });
    mount({ pantryFoodIds: ["sweet-potato", "olive-oil"] });
    fireEvent.click(screen.getByRole("button", { name: /plan today from my pantry/i }));
    expect(trackSpy).toHaveBeenCalledWith("pantry_planned", { foods: 2 });
    await waitFor(() => expect(push).toHaveBeenCalledWith("/today?pantry=1"));
    expect(generate).toHaveBeenCalled();
    expect(screen.queryByText("Pro")).toBeNull();
  });

  it("explains a failed plan instead of navigating", async () => {
    generate.mockResolvedValue(null);
    mount({ pantryFoodIds: ["sweet-potato"] });
    fireEvent.click(screen.getByRole("button", { name: /plan today from my pantry/i }));
    await waitFor(() => expect(screen.getByText(/couldn.t build a day/i)).toBeInTheDocument());
    expect(push).not.toHaveBeenCalled();
  });

  it("waits for ticked foods before planning", () => {
    mount();
    expect(screen.getByRole("button", { name: /plan today from my pantry/i })).toBeDisabled();
  });

  it("lists what today's plan is missing and adds a bought item to the pantry", () => {
    const plan = {
      date: localIsoDate(),
      meals: { lunch: { recipeId: "sweet-potato-puree", reason: "", safetyNotes: [], introducesAllergen: null } },
      summary: "",
      stageId: 1,
    } as DayPlan;
    mount({ plan, pantryFoodIds: ["olive-oil"] });
    const gap = screen.getByRole("list", { name: "Missing for today" });
    expect(within(gap).getByText("Sweet potato")).toBeInTheDocument();
    expect(within(gap).getByText("For lunch")).toBeInTheDocument();
    fireEvent.click(within(gap).getByRole("checkbox", { name: /got sweet potato/i }));
    expect(screen.getByText(/you have everything for today/i)).toBeInTheDocument();
  });

  it("explains an empty search", () => {
    mount();
    fireEvent.change(screen.getByLabelText("Search foods"), { target: { value: "zzzz" } });
    expect(screen.getByText("No food by that name")).toBeInTheDocument();
  });
});
