import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { params } = vi.hoisted(() => ({ params: { value: { id: "sweet-potato-puree" } as { id: string } } }));
vi.mock("next/navigation", () => ({
  useParams: () => params.value,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const { trackSpy } = vi.hoisted(() => ({ trackSpy: vi.fn() }));
vi.mock("@/lib/track", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/track")>()), track: trackSpy }));

import { RecipeDetail } from "./recipe-detail";
import { RECIPES } from "@/data/recipes";
import { installStorageStub } from "@/components/explore/test-storage";
import { AppStateProvider, initialState, useApp } from "@/lib/app-state";
import { localIsoDate } from "@/lib/domain/tracking";
import type { BabyProfile, DayPlan } from "@/lib/domain/types";

/**
 * Recipe page: the personal verdict verbatim, units, the cook link, Add to
 * today (engine re-check, verbatim block, swap on success), free favourites,
 * print and the usage events.
 */

const NOW = new Date(2026, 10, 24, 9, 0, 0);

// jsdom has no matchMedia; the ds Sheet reads it to pick bottom sheet vs dialog.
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

const profile: BabyProfile = {
  name: "Milo",
  birthDate: "2026-03-24", // 8 months at NOW
  feedingApproach: "mixed",
  dietStyle: "none",
  allergenAvoid: [],
  dislikedFoodIds: [],
  likedFoodIds: [],
  units: "us",
};

function plan(): DayPlan {
  return {
    date: localIsoDate(),
    meals: {
      breakfast: { recipeId: "blueberry-porridge", reason: "", safetyNotes: [], introducesAllergen: null },
      lunch: { recipeId: "beef-curry-with-rice", reason: "", safetyNotes: [], introducesAllergen: null },
    },
    summary: "",
    stageId: 2,
  } as DayPlan;
}

function Probe() {
  const { state } = useApp();
  return <output data-testid="probe">{JSON.stringify({ lunch: state.plan?.meals.lunch?.recipeId ?? null, saved: state.savedRecipeIds })}</output>;
}

function mount(extra: Record<string, unknown> = {}) {
  window.localStorage.setItem("tinytable.state.v2", JSON.stringify({ ...initialState(), profile, ...extra }));
  return render(
    <AppStateProvider>
      <RecipeDetail />
      <Probe />
    </AppStateProvider>,
  );
}

const probe = () => JSON.parse(screen.getByTestId("probe").textContent ?? "{}");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  installStorageStub();
  params.value = { id: "sweet-potato-puree" };
  trackSpy.mockClear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("RecipeDetail", () => {
  it("shows the hero, the screened verdict, ingredients with units and the cook link", () => {
    mount();
    expect(screen.getByRole("heading", { level: 1, name: "Sweet potato purée" })).toBeInTheDocument();
    // Age said once: the facts row and one ok callout, no extra verdict badge.
    expect(screen.getByText(/fine for milo at 8 months/i)).toBeInTheDocument();
    expect(screen.queryByText("Safe for your baby")).toBeNull();
    const list = screen.getByRole("list", { name: "Ingredients" });
    expect(within(list).getByText("Sweet potato")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /start cooking/i }).getAttribute("href")).toBe(
      "/cook/sweet-potato-puree?back=%2Frecipes%2Fsweet-potato-puree",
    );
  });

  it("shows each amount once, in the chosen units", () => {
    mount();
    const list = screen.getByRole("list", { name: "Ingredients" });
    expect(within(list).getByText("1 large")).toBeInTheDocument();
    expect(list.textContent).not.toContain("1 large (1 large");
    fireEvent.click(screen.getByRole("radio", { name: "Metric" }));
    expect(within(list).getByText("1 large (about 300 g)")).toBeInTheDocument();
  });

  it("keeps a too-old recipe calm: an info 'Not yet', not a red alert", () => {
    params.value = { id: "hummus-with-veggie-fingers" };
    mount();
    expect(screen.queryByRole("alert")).toBeNull();
    const section = screen.getByRole("region", { name: "Safety check" });
    expect(section).toHaveTextContent("Not yet");
    expect(section).toHaveTextContent("Suited to 12–36 months; your baby is 8 months.");
  });

  it("keeps true hazards red and verbatim (added salt in the first year)", () => {
    params.value = { id: "ham-flatbread" };
    mount();
    expect(screen.getByRole("alert")).toHaveTextContent("Added salt isn't used in the first year: baby kidneys can't handle it yet.");
  });

  it("shows the published source near the title and in a Source section", () => {
    mount();
    const recipe = RECIPES.find((r) => r.id === "sweet-potato-puree")!;
    const from = screen.getAllByRole("link", { name: new RegExp(recipe.source.publisher.replace(/[()]/g, ".")) });
    expect(from[0]).toHaveAttribute("href", recipe.source.url);
    expect(screen.getByRole("heading", { name: "Source" })).toBeInTheDocument();
  });

  it("says 'Time not stated' instead of 0 min", () => {
    const unstated = RECIPES.find((r) => r.timeNotStated)!;
    params.value = { id: unstated.id };
    mount();
    expect(screen.getAllByText("Not stated").length).toBeGreaterThan(0);
    expect(document.body.textContent).not.toMatch(/\b0 ?min/);
  });

  it("leaves portions out when the source doesn't say", () => {
    mount(); // sweet potato purée: no servings stated
    expect(screen.queryByText("Portions")).toBeNull();
    expect(screen.queryByText("Not stated")).toBeNull(); // its time IS stated
  });

  it("puts storage tips in a warn Callout after the method", () => {
    mount();
    const box = screen.getByRole("region", { name: "Storing it safely" });
    expect(box).toHaveTextContent(/refrigerate leftovers/i);
  });

  it("asks for a birthday instead of guessing without a profile", () => {
    window.localStorage.setItem("tinytable.state.v2", JSON.stringify(initialState()));
    render(
      <AppStateProvider>
        <RecipeDetail />
      </AppStateProvider>,
    );
    expect(screen.getByText(/get a personal safety check/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add birthday" })).toHaveAttribute("href", "/onboarding");
  });

  it("teaches its way out of an unknown id", () => {
    params.value = { id: "nope" };
    mount();
    expect(screen.getByText("Recipe not found")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to recipes" })).toHaveAttribute("href", "/explore");
  });
});

describe("Add to today", () => {
  it("swaps the recipe into the chosen slot of today's plan", () => {
    mount({ plan: plan() });
    fireEvent.click(screen.getByRole("button", { name: "Add to today" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("radio", { name: "Lunch" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Add to lunch" }));
    expect(probe().lunch).toBe("sweet-potato-puree");
    expect(screen.getAllByRole("status").some((n) => /added to today.s lunch/i.test(n.textContent ?? ""))).toBe(true);
  });

  it("refuses a blocked recipe with the engine's words and changes nothing", () => {
    params.value = { id: "ham-flatbread" };
    mount({ plan: plan() });
    fireEvent.click(screen.getByRole("button", { name: "Add to today" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("radio", { name: "Lunch" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Add to lunch" }));
    expect(within(dialog).getByText(/can't go on the table/i)).toBeInTheDocument();
    expect(probe().lunch).toBe("beef-curry-with-rice");
  });

  it("points to setting the table when there is no plan today", () => {
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Add to today" }));
    expect(screen.getByRole("link", { name: /set today's plan first/i })).toHaveAttribute("href", "/today");
  });
});

describe("Favourite (free)", () => {
  it("saves and unsaves for everyone, and counts the save", () => {
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Add to favorites" }));
    expect(probe().saved).toEqual(["sweet-potato-puree"]);
    expect(trackSpy).toHaveBeenCalledWith("favourite_added");
    expect(screen.getByRole("button", { name: "Remove from favorites" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Remove from favorites" }));
    expect(probe().saved).toEqual([]);
    expect(screen.queryByText("Pro")).toBeNull();
  });
});

describe("Tracking and print", () => {
  it("counts a recipe view once on open", () => {
    mount();
    expect(trackSpy.mock.calls.filter((c) => c[0] === "recipe_viewed")).toHaveLength(1);
  });

  it("prints the recipe and counts it", () => {
    const print = vi.fn();
    window.print = print;
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Print" }));
    expect(print).toHaveBeenCalled();
    expect(trackSpy).toHaveBeenCalledWith("print", { what: "recipe" });
  });
});
