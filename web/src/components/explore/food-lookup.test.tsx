import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const { trackSpy } = vi.hoisted(() => ({ trackSpy: vi.fn() }));
vi.mock("@/lib/track", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/track")>()), track: trackSpy }));

import { FoodLookup } from "./food-lookup";
import { installStorageStub } from "./test-storage";
import { AppStateProvider, initialState } from "@/lib/app-state";
import type { BabyProfile } from "@/lib/domain/types";

/**
 * "Can my baby eat X?": the engine answers for THIS baby. Tests pin an
 * 8-month-old and check the two archetypes: a hard redline (honey) and a
 * plain yes (strawberries), with the guidance badges beside the verdict.
 */

// Fixed clock: 2026-11-24 09:00 local. Birthdate 2026-03-24 = 8 months.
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

/** Type a term and tap the row for `food` (rows are named "Ask about <food>: <verdict>"). */
function askAbout(term: string, food: string) {
  const input = screen.getByLabelText(/can (milo|my baby) eat/i);
  fireEvent.change(input, { target: { value: term } });
  fireEvent.click(screen.getByRole("button", { name: new RegExp("^ask about " + food + ":", "i") }));
}

beforeEach(() => {
  // Date only: faking the full timer set replaces jsdom's localStorage.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  installStorageStub();
  trackSpy.mockClear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("FoodLookup: engine answers for this baby", () => {
  it("answers the most-asked foods before anyone types", () => {
    seed();
    mount();
    expect(screen.getByText("Most asked")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^ask about honey: not before 12 months$/i })).toBeInTheDocument();
  });

  it("answers honey at 8 months with the danger redline plus FDA/AAP badges", () => {
    seed();
    mount();
    askAbout("honey", "honey");

    const answer = screen.getByRole("region", { name: "Honey: the answer" });
    const badge = within(answer).getByText("Not before 12 months");
    expect(badge.className).toContain("danger");

    // Engine strings, verbatim, inside a danger Callout (role=alert).
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Honey is off the table before 12 months (infant botulism risk).");
    expect(alert).toHaveTextContent("Honey starts at 12 months; your baby is 8 months.");

    // One badge set per redline line.
    expect(screen.getAllByText("FDA").length).toBeGreaterThan(0);
    expect(screen.getAllByText("AAP").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: /full honey guide/i })).toHaveAttribute("href", "/foods/honey");
  });

  it("puts a not-yet age block in a danger Callout, verbatim", () => {
    seed();
    mount();
    askAbout("grape", "grapes");
    const answer = screen.getByRole("region", { name: "Grapes: the answer" });
    expect(within(answer).getByRole("alert")).toHaveTextContent("Grapes starts at 9 months; your baby is 8 months.");
  });

  it("answers strawberries at 8 months with the brand yes-from-age badge", () => {
    seed();
    mount();
    askAbout("strawb", "strawberries");

    const answer = screen.getByRole("region", { name: "Strawberries: the answer" });
    const badge = within(answer).getByText("Yes, from 6 months");
    expect(badge.className).toContain("brand");
    // No redline text leaked in.
    expect(screen.queryByText(/off the table/i)).toBeNull();
  });

  it("speaks the avoid list for a food in an avoided allergen group", () => {
    seed({ allergenAvoid: ["egg"] });
    mount();
    askAbout("egg", "egg");
    const answer = screen.getByRole("region", { name: /: the answer$/ });
    expect(within(answer).getByText("On your avoid list")).toBeInTheDocument();
    expect(within(answer).getByRole("alert")).toBeInTheDocument();
  });

  it("browses a category from the chips, then returns to the list", () => {
    seed();
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Fruits" }));
    expect(screen.getByRole("button", { name: /^ask about strawberries:/i })).toBeInTheDocument();
    askAbout("grape", "grapes");
    fireEvent.click(screen.getByRole("button", { name: "Look up another food" }));
    expect(screen.getByRole("list", { name: "Foods" })).toBeInTheDocument();
  });

  it("shows the add-a-birthday state instead of guessing when there is no profile", () => {
    mount(); // no seeded state, no profile
    askAbout("honey", "honey");
    expect(screen.getByTestId("lookup-no-profile")).toBeInTheDocument();
    expect(screen.getByText(/add your baby/i)).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Honey: the answer" })).queryByText("Not before 12 months")).toBeNull();
  });

  it("counts a lookup (verdict only, no food) when a parent opens an answer, not for the desktop preview", () => {
    seed();
    mount();
    expect(trackSpy).not.toHaveBeenCalledWith("food_lookup", expect.anything());
    askAbout("honey", "honey");
    expect(trackSpy).toHaveBeenCalledWith("food_lookup", { verdict: "redline" });
  });

  it("explains an unknown food instead of a blank list", () => {
    seed();
    mount();
    fireEvent.change(screen.getByLabelText(/can milo eat/i), { target: { value: "zzzz" } });
    expect(screen.getByText(/no food by that name yet/i)).toBeInTheDocument();
  });
});
