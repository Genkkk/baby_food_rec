import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ExploreScreen reads the deep-link param through the app router — outside
// a Next runtime these hooks need a stand-in, with a mutable search string
// so one test can exercise the /explore?q= prefill.
const { searchParams, replace } = vi.hoisted(() => ({
  searchParams: { value: new URLSearchParams() },
  replace: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => searchParams.value,
  useRouter: () => ({ replace }),
}));

import { ExploreScreen } from "./explore-screen";
import { installStorageStub } from "./test-storage";
import { AppStateProvider, initialState } from "@/lib/app-state";
import type { BabyProfile } from "@/lib/domain/types";

/**
 * The library grid: chips filter, search narrows, and an impossible
 * combination teaches its way out (FR-08 AC5) instead of dead-ending.
 */

const NOW = new Date(2026, 10, 24, 9, 0, 0); // fixed clock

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

function mount() {
  window.localStorage.setItem(
    "tinytable.state.v2",
    JSON.stringify({ ...initialState(), profile }),
  );
  return render(
    <AppStateProvider>
      <ExploreScreen />
    </AppStateProvider>,
  );
}

const cardLinks = () =>
  screen.queryAllByRole("link").filter((a) => a.getAttribute("href")?.startsWith("/recipes/"));

const shows = (name: string) => screen.queryAllByText(name).length > 0;

beforeEach(() => {
  // Date only — faking the full timer set replaces jsdom's localStorage.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  installStorageStub();
  searchParams.value = new URLSearchParams();
  replace.mockClear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Explore library — filters", () => {
  it("shows the whole (unrestricted) library by default", () => {
    mount();
    expect(cardLinks().length).toBeGreaterThan(10);
    expect(shows("Roasted sweet potato purée")).toBe(true);
  });

  it("narrows to stage 4 and back", () => {
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Stage 4" }));
    expect(shows("Mini beef burgers & sweet potato wedges")).toBe(true);
    expect(shows("Roasted sweet potato purée")).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Stage 4" })); // toggle off
    expect(shows("Roasted sweet potato purée")).toBe(true);
  });

  it("keeps only recipes that can fill the chosen slot", () => {
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Lunch" }));
    expect(shows("Roasted sweet potato purée")).toBe(true); // lunch slot
    expect(shows("Peanut butter oatmeal (first peanut taste)")).toBe(false); // breakfast-only
  });

  it("applies the ≤ 15 min quick filter", () => {
    mount();
    fireEvent.click(screen.getByRole("button", { name: "≤ 15 min" }));
    expect(shows("Pear & spinach smooth purée")).toBe(true); // 5 + 8 min
    expect(shows("Roasted sweet potato purée")).toBe(false); // 5 + 40 min
  });

  it("applies the vegetarian chip (no meat or fish)", () => {
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Vegetarian" }));
    expect(shows("Roasted sweet potato purée")).toBe(true);
    expect(shows("Beef & broccoli iron purée")).toBe(false);
  });

  it("searches by recipe or ingredient name", () => {
    mount();
    fireEvent.change(screen.getByPlaceholderText(/search recipes/i), {
      target: { value: "peanut butter oatmeal" },
    });
    expect(shows("Peanut butter oatmeal (first peanut taste)")).toBe(true);
    expect(shows("Roasted sweet potato purée")).toBe(false);
  });
});

describe("Explore — deep-linked lookup (?q=)", () => {
  it("prefills the lookup from the param and then cleans the URL", () => {
    searchParams.value = new URLSearchParams("q=Strawberries");
    mount();
    const input = screen.getByLabelText(/can baby eat/i);
    expect(input).toHaveValue("Strawberries");
    expect(screen.getByRole("button", { name: /ask about strawberries/i })).toBeInTheDocument();
    // read once on mount, then the param is dropped
    expect(replace).toHaveBeenCalledWith("/explore", { scroll: false });
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it("leaves the URL alone when there is no param", () => {
    mount();
    expect(replace).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/can baby eat/i)).toHaveValue("");
  });
});

describe("Explore library — empty state (FR-08 AC5)", () => {
  it("hints to loosen filters and offers to clear them", () => {
    mount();
    fireEvent.change(screen.getByPlaceholderText(/search recipes/i), {
      target: { value: "zzzz" },
    });
    expect(cardLinks()).toHaveLength(0);
    expect(screen.getByText("Nothing matches yet")).toBeInTheDocument();
    expect(screen.getByText(/loosen a filter/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(cardLinks().length).toBeGreaterThan(10);
  });
});
