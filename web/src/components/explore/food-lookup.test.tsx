import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FoodLookup } from "./food-lookup";
import { installStorageStub } from "./test-storage";
import { AppStateProvider, initialState } from "@/lib/app-state";
import type { BabyProfile } from "@/lib/domain/types";

/**
 * "Can baby eat X?" — the engine answers for THIS baby. Tests pin an
 * 8-month-old and check the two archetypes: a hard redline (honey) and a
 * plain yes (strawberries), with the guidance badges beside the verdict.
 */

// Fixed clock: 2026-11-24 09:00 local. Birthdate 2026-03-24 → 8 months.
const NOW = new Date(2026, 10, 24, 9, 0, 0);

const profile: BabyProfile = {
  name: "Milo",
  birthDate: "2026-03-24",
  feedingApproach: "mixed",
  dietStyle: "none",
  allergenAvoid: [],
  dislikedFoodIds: [],
  likedFoodIds: [],
  units: "us",
};

function seed(profileOverride?: Partial<BabyProfile>) {
  window.localStorage.setItem(
    "tinytable.state.v2",
    JSON.stringify({ ...initialState(), profile: { ...profile, ...profileOverride } }),
  );
}

function mount() {
  return render(
    <AppStateProvider>
      <FoodLookup />
    </AppStateProvider>,
  );
}

/** Type a term and tap the suggestion for `food` (buttons are labelled "Ask about …"). */
function askAbout(term: string, food: string) {
  const input = screen.getByLabelText(/can baby eat/i);
  fireEvent.change(input, { target: { value: term } });
  fireEvent.click(screen.getByRole("button", { name: new RegExp("ask about " + food + "$", "i") }));
}

beforeEach(() => {
  // Date only — faking the full timer set replaces jsdom's localStorage.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  installStorageStub();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("FoodLookup — engine answers for this baby", () => {
  it("answers honey at 8 months with the berry redline plus FDA/AAP badges", () => {
    seed();
    mount();
    askAbout("honey", "honey");

    const chip = screen.getByText("Not before 12 months");
    expect(chip.className).toContain("berry");

    // Engine strings, verbatim.
    expect(
      screen.getByText("Honey is off the table before 12 months (infant botulism risk)."),
    ).toBeInTheDocument();
    expect(screen.getByText("Honey starts at 12 months; your baby is 8 months.")).toBeInTheDocument();

    // One badge set per redline line.
    expect(screen.getAllByText("FDA").length).toBeGreaterThan(0);
    expect(screen.getAllByText("AAP").length).toBeGreaterThan(0);
  });

  it("answers strawberries at 8 months with the mint yes-from-age chip", () => {
    seed();
    mount();
    askAbout("strawb", "strawberries");

    const chip = screen.getByText("Yes — from 6 months");
    expect(chip.className).toContain("mint");
    // No redline text leaked in.
    expect(screen.queryByText(/off the table/i)).toBeNull();
  });

  it("shows the add-a-birthday state instead of guessing when there is no profile", () => {
    mount(); // no seeded state → no profile
    askAbout("honey", "honey");
    expect(screen.getByText(/add your baby/i)).toBeInTheDocument();
    expect(screen.queryByText("Not before 12 months")).toBeNull();
  });
});
