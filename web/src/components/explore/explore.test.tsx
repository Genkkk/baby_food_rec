import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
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
  useRouter: () => ({ replace, push: vi.fn() }),
}));
// The pantry block asks core's planner for a day; not exercised here.
vi.mock("@/lib/use-planner", () => ({ usePlanner: () => ({ generate: vi.fn(), loading: false }) }));

import { ExploreScreen } from "./explore-screen";
import { RECIPES } from "@/data/recipes";
import { splitName } from "./display";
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

/** Page through "Show N more" so every matching card is in the DOM. */
function expandAll() {
  for (let i = 0; i < 20; i++) {
    const more = screen.queryByRole("button", { name: /^show \d+ more$/i });
    if (!more) return;
    fireEvent.click(more);
  }
}

const cardLinks = () =>
  screen.queryAllByRole("link").filter((a) => a.getAttribute("href")?.startsWith("/recipes/"));

/** Cards show the name without its parenthetical (that goes on its own line). */
const shows = (name: string) => {
  expandAll();
  return screen.queryAllByText(splitName(name).main).length > 0;
};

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

describe("Explore library: filters", () => {
  it("shows the whole (unrestricted) library by default", () => {
    mount();
    expect(cardLinks().length).toBeGreaterThan(10);
    expect(shows("Sweet potato purée")).toBe(true);
  });

  it("narrows by stage (plain names, no stage numbers) and back", () => {
    mount();
    expect(screen.queryByRole("button", { name: /^stage \d/i })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Self-feeding" }));
    expect(shows("Ham flatbread")).toBe(true);
    expect(shows("Sweet potato purée")).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Self-feeding" })); // toggle off
    expect(shows("Sweet potato purée")).toBe(true);
  });

  it("keeps only recipes that can fill the chosen slot", () => {
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Lunch" }));
    expect(shows("Sweet potato purée")).toBe(true); // lunch slot
    expect(shows("Blueberry porridge")).toBe(false); // breakfast-only
  });

  it("applies the 15-minute quick filter, and an unstated time never counts as quick", () => {
    mount();
    fireEvent.click(screen.getByRole("button", { name: "15 min or less" }));
    expect(shows("Apple and blueberry stew")).toBe(true); // 15 min
    expect(shows("African stew")).toBe(false); // 35 min
    const unstated = RECIPES.find((r) => (r as { timeNotStated?: boolean }).timeNotStated);
    expandAll();
    if (unstated) expect(cardLinks().some((a) => a.getAttribute("href") === "/recipes/" + unstated.id)).toBe(false);
  });

  it("applies the vegetarian chip (no meat or fish)", () => {
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Vegetarian" }));
    expect(shows("Sweet potato purée")).toBe(true);
    expect(shows("Beef curry with rice")).toBe(false);
  });

  it("searches by recipe or ingredient name", () => {
    mount();
    fireEvent.change(screen.getByLabelText("Search recipes"), {
      target: { value: "blueberry porridge" },
    });
    expect(shows("Blueberry porridge")).toBe(true);
    expect(shows("Sweet potato purée")).toBe(false);
  });

  it("cards show texture and time, never a 'Safe for your baby' pill", () => {
    mount();
    expect(screen.queryByText("Safe for your baby")).toBeNull();
    expandAll();
    const card = cardLinks().find((a) => a.getAttribute("href") === "/recipes/sweet-potato-puree")!;
    expect(card).toHaveTextContent("Smooth purée");
    expect(card).toHaveTextContent("10 min");
  });

  it("marks a recipe that's too old for the baby with a calm 'Not yet'", () => {
    mount();
    expandAll();
    const card = cardLinks().find((a) => a.getAttribute("href") === "/recipes/ham-flatbread")!;
    const chip = within(card).getByText("Not yet");
    expect(chip.className).toContain("info");
  });
});

describe("Explore: deep-linked lookup (?q=)", () => {
  it("prefills the lookup from the param and then cleans the URL", () => {
    searchParams.value = new URLSearchParams("q=Strawberries");
    mount();
    const input = screen.getByLabelText(/can milo eat/i);
    expect(input).toHaveValue("Strawberries");
    // The match already carries Milo's verdict before any tap.
    expect(screen.getByRole("button", { name: /ask about strawberries: yes, from 6 months/i })).toBeInTheDocument();
    // read once on mount, then the param is dropped
    expect(replace).toHaveBeenCalledWith("/explore", { scroll: false });
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it("leaves the URL alone when there is no param", () => {
    mount();
    expect(replace).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/can milo eat/i)).toHaveValue("");
  });
});

describe("Explore library: empty state (FR-08 AC5)", () => {
  it("hints to loosen filters and offers to clear them", () => {
    mount();
    fireEvent.change(screen.getByLabelText("Search recipes"), {
      target: { value: "zzzz" },
    });
    expect(cardLinks()).toHaveLength(0);
    expect(screen.getByText("Nothing matches yet")).toBeInTheDocument();
    expect(screen.getByText(/loosen a filter/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(cardLinks().length).toBeGreaterThan(10);
  });
});

describe("Explore: pantry block and favorites filter", () => {
  it("is the pantry: ticking a quick food updates what you can cook", () => {
    mount();
    const block = screen.getByRole("region", { name: "Cook from what you have" });
    expect(block).toHaveAttribute("id", "pantry");
    expect(screen.queryByRole("link", { name: /^pantry$/i })).toBeNull(); // no header button
    fireEvent.click(within(block).getByRole("button", { name: "Tick Sweet potato" }));
    expect(within(block).getByRole("list", { name: "Recipes you can make" })).toHaveTextContent("Sweet potato purée");
  });

  it("offers a Favorites chip only when there are favorites, and it narrows to them", () => {
    mount();
    expect(screen.queryByRole("button", { name: "Favorites" })).toBeNull();
    cleanup();
    window.localStorage.setItem(
      "tinytable.state.v2",
      JSON.stringify({ ...initialState(), profile, savedRecipeIds: ["sweet-potato-puree"] }),
    );
    render(
      <AppStateProvider>
        <ExploreScreen />
      </AppStateProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Favorites" }));
    expect(cardLinks().map((a) => a.getAttribute("href"))).toEqual(["/recipes/sweet-potato-puree"]);
  });
});
