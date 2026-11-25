import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PackNote, isPackableRecipe } from "./pack-note";
import { AppStateProvider } from "@/lib/app-state";
import { RECIPES } from "@/data/recipes";
import { FREE_ENTITLEMENT } from "@/lib/domain/billing";
import { localIsoDate } from "@/lib/domain/tracking";

const KEY = "tinytable.state.v2";
// Relative to the real clock so the weekday math never breaks.
const today = localIsoDate(new Date());
const weekday = new Date(today + "T12:00:00").getDay();
const dayName = new Date(today + "T12:00:00").toLocaleDateString("en-US", { weekday: "long" });

const PACKABLE = RECIPES.find((r) => isPackableRecipe(r))!;
const FRESH = RECIPES.find((r) => !isPackableRecipe(r))!;

function seed(daycare: { days: number[]; nutFree: boolean; lunch: "packed" | "daycare" } | null) {
  window.localStorage.setItem(
    KEY,
    JSON.stringify({
      version: 2,
      deviceId: "t",
      profile: {
        name: "Milo",
        birthDate: "2026-02-24",
        feedingApproach: "mixed",
        dietStyle: "none",
        allergenAvoid: [],
        dislikedFoodIds: [],
        likedFoodIds: [],
        units: "us",
      },
      onboardedAt: today,
      consentAcceptedAt: today,
      plan: null,
      history: [],
      logs: [],
      exposures: [],
      savedRecipeIds: [],
      pantryFoodIds: [],
      entitlement: FREE_ENTITLEMENT,
      usage: null,
      trialStartedAt: null,
      rejected: null,
      praise: { dismissedOn: null, earned: [] },
      tomorrowPlan: null,
      shopping: null,
      mode: null,
      daycare,
      allergenOrder: null,
      lapse: null,
      childId: "t",
    }),
  );
}

function renderNote(recipe: typeof PACKABLE) {
  return render(
    <AppStateProvider>
      <PackNote slot="lunch" recipe={recipe} date={today} onSwap={vi.fn()} />
    </AppStateProvider>,
  );
}

describe("PackNote", () => {
  afterEach(() => window.localStorage.clear());

  it("shows the packable chip when she packs and the recipe travels well", async () => {
    seed({ days: [weekday], nutFree: false, lunch: "packed" });
    renderNote(PACKABLE);
    expect(
      await screen.findByText("Pack for daycare: " + PACKABLE.name + " travels well"),
    ).toBeInTheDocument();
  });

  it("offers a swap when the recipe is best fresh", async () => {
    seed({ days: [weekday], nutFree: false, lunch: "packed" });
    const onSwap = vi.fn();
    render(
      <AppStateProvider>
        <PackNote slot="lunch" recipe={FRESH} date={today} onSwap={onSwap} />
      </AppStateProvider>,
    );
    expect(
      await screen.findByText("This one is best fresh — swap for a packable lunch?"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Swap" }));
    expect(onSwap).toHaveBeenCalledTimes(1);
  });

  it("says to log what daycare reports when they provide lunch", async () => {
    seed({ days: [weekday], nutFree: true, lunch: "daycare" });
    renderNote(PACKABLE);
    expect(
      await screen.findByText("Daycare provides lunch on " + dayName + " — log what they say she ate."),
    ).toBeInTheDocument();
  });

  it("stays quiet on non-daycare days", async () => {
    seed({ days: [(weekday + 1) % 7], nutFree: false, lunch: "packed" });
    const { container } = renderNote(PACKABLE);
    // Nothing renders until hydration resolves — then still nothing.
    await screen.findByRole("generic", { hidden: true });
    expect(container).toBeEmptyDOMElement();
  });
});
