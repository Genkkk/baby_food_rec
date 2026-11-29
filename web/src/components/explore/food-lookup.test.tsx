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
    expect(screen.getByRole("button", { name: /^ask about honey: not before 2 years$/i })).toBeInTheDocument();
  });

  it("answers honey at 8 months with the danger redline plus FDA/AAP badges", () => {
    seed();
    mount();
    askAbout("honey", "honey");

    const answer = screen.getByRole("region", { name: "Honey: the answer" });
    const badge = within(answer).getByText("Not before 2 years");
    expect(badge.className).toContain("danger");

    // Engine strings, verbatim, inside a danger Callout (role=alert).
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("No honey before 2 years. Medical guidance sets the minimum at 12 months (infant botulism risk); TinyTable waits until age 2 to be extra careful.");
    // One verdict sentence: the specific redline, not the generic age line or the food's note.
    expect(alert).not.toHaveTextContent("Honey starts at 12 months");
    expect(answer).not.toHaveTextContent(/infant botulism risk before then/);
    expect(answer).not.toHaveTextContent(/engine/i);

    // One plain source line, with links.
    expect(within(answer).getByText(/checked against/i)).toHaveTextContent(/FDA/);
    expect(within(answer).getByRole("link", { name: /^FDA:/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /full honey guide/i })).toHaveAttribute("href", "/foods/honey");
  });

  it("puts a not-yet age block in a calm info Callout (not red), verbatim", () => {
    seed();
    mount();
    askAbout("edamame", "edamame");
    const answer = screen.getByRole("region", { name: "Edamame: the answer" });
    expect(within(answer).queryByRole("alert")).toBeNull();
    expect(answer).toHaveTextContent("Edamame starts at 9 months; your baby is 8 months.");
    expect(within(answer).getByText(/^Not yet, starts at 9 months$/).className).toContain("info");
  });

  it("answers strawberries at 8 months with the ok (sage) yes-from-age badge", () => {
    seed();
    mount();
    askAbout("strawb", "strawberries");

    const answer = screen.getByRole("region", { name: "Strawberries: the answer" });
    const badge = within(answer).getByText("Yes, from 6 months");
    expect(badge.className).toContain("ok");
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
    expect(within(screen.getByRole("region", { name: "Honey: the answer" })).queryByText("Not before 2 years")).toBeNull();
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
