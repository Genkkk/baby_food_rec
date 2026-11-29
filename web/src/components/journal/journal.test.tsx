import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Node ≥ 25 ships an experimental global `localStorage` that, without
 * --localstorage-file, is a method-less stub shadowing jsdom's. Install a
 * real Storage before anything reads it (the app state hydrates from it).
 */
function installLocalStorage(): void {
  const data = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return data.size;
    },
    key: (i) => [...data.keys()][i] ?? null,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, String(v)),
    removeItem: (k) => void data.delete(k),
    clear: () => data.clear(),
  };
  Object.defineProperty(window, "localStorage", { value: storage, configurable: true, writable: true });
}
installLocalStorage();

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

const push = vi.fn();
const trackSpy = vi.hoisted(() => vi.fn());
vi.mock("@/lib/track", async (orig) => ({ ...(await orig<typeof import("@/lib/track")>()), track: trackSpy }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, prefetch: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/journal",
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode } & Record<string, unknown>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
// Food art is content (SVG illustrations); stub it so the suite never depends on glyph coverage.
vi.mock("@/components/food-art/food-art", () => ({ FoodArt: ({ id }: { id: string }) => <span data-testid="food-art" data-id={id} /> }));
vi.mock("@/components/food-art/meal-art", () => ({ MealArt: ({ recipeId }: { recipeId: string }) => <span data-testid="meal-art" data-id={recipeId} /> }));

import { AppStateProvider, initialState, type TinyTableState } from "@/lib/app-state";
import type { AllergenExposure } from "@/lib/domain/types";
import { ToastProvider } from "@/components/ds";
import { JournalScreen } from "@/components/journal/journal-screen";
import { AllergensScreen } from "@/components/journal/allergens/allergens-screen";
import { EMERGENCY_COPY } from "@/components/journal/reaction-notice";

// ---- fixtures ----

const KEY = "tinytable.state.v2";
/** Thursday 26 Nov 2026, noon local. The week under test is Mon 23 to Sun 29 Nov. */
const NOW = new Date(2026, 10, 26, 12, 0);

function seed(over: Partial<TinyTableState> = {}) {
  window.localStorage.setItem(KEY, JSON.stringify({ ...initialState(), ...over }));
}
function persisted(): TinyTableState {
  return JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as TinyTableState;
}
const profile = (over: Partial<NonNullable<TinyTableState["profile"]>> = {}) => ({
  name: "Milo",
  birthDate: "2026-05-20",
  feedingApproach: "mixed" as const,
  dietStyle: "none" as const,
  allergenAvoid: [] as AllergenExposure["group"][],
  dislikedFoodIds: [],
  likedFoodIds: [],
  units: "us" as const,
  ...over,
});
let seq = 0;
const log = (o: Partial<TinyTableState["logs"][number]> & { date: string; mealSlot: TinyTableState["logs"][number]["mealSlot"] }) => ({
  id: "log-" + ++seq,
  recipeId: null as string | null,
  foodIds: [] as string[],
  amount: "some" as const,
  reaction: false,
  createdAt: o.date + "T12:00:00.000Z",
  ...o,
});

function renderWith(ui: ReactNode) {
  return render(
    <AppStateProvider>
      <ToastProvider>{ui}</ToastProvider>
    </AppStateProvider>,
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  window.localStorage.clear();
  push.mockClear();
  trackSpy.mockClear();
  seq = 0;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const dialog = () => screen.getByRole("dialog");
const todayColumn = () => document.querySelector("[data-today]") as HTMLElement;
const toast = () => screen.getByRole("status");

// ===== Shared Progress header =====

describe("Journal header", () => {
  it("is one destination: a Meals | Allergens switch that navigates between the routes", async () => {
    seed({ profile: profile() });
    renderWith(<JournalScreen />);
    expect(await screen.findByRole("heading", { level: 1, name: "Journal" })).toBeInTheDocument();
    const sw = screen.getByRole("radiogroup", { name: "Journal view" });
    expect(within(sw).getByRole("radio", { name: "Meals" })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(within(sw).getByRole("radio", { name: "Allergens" }));
    expect(push).toHaveBeenCalledWith("/allergens");
    cleanup();

    seed({ profile: profile() });
    renderWith(<AllergensScreen />);
    const sw2 = await screen.findByRole("radiogroup", { name: "Journal view" });
    expect(within(sw2).getByRole("radio", { name: "Allergens" })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(within(sw2).getByRole("radio", { name: "Meals" }));
    expect(push).toHaveBeenCalledWith("/journal");
  });
});

// ===== Journal =====

describe("JournalScreen", () => {
  it("leads with foods tried and the streak, then the week strip with logged marks, today highlighted and future days locked", async () => {
    seed({
      profile: profile(),
      logs: [
        log({ date: "2026-11-24", mealSlot: "breakfast", recipeId: "omelette-fingers", foodIds: ["egg"], amount: "loved" }),
        log({ date: "2026-11-25", mealSlot: "lunch", foodIds: ["broccoli"], amount: "none", reaction: true, reactionNote: "hives" }),
      ],
    });
    renderWith(<JournalScreen />);
    const hero = await screen.findByTestId("journal-hero");
    const bar = within(hero).getByRole("progressbar", { name: /Foods tried/ });
    expect(Number(bar.getAttribute("aria-valuenow"))).toBeGreaterThan(0);
    expect(within(hero).getByRole("group", { name: /^Streak: \d+ days?$/ })).toBeInTheDocument();

    const week = screen.getByRole("group", { name: "This week" });
    expect(week.querySelectorAll("[data-day]")).toHaveLength(7);
    expect(todayColumn()).toHaveAttribute("aria-label", "Thu, Nov 26");
    expect(screen.getByRole("button", { name: "Breakfast: Loved it, edit" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lunch: Not today, reaction, edit" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Dinner: not logged" })).toHaveLength(7);
    expect(screen.getByRole("button", { name: "Fri, Nov 27: upcoming" })).toBeDisabled();

    const summary = screen.getByTestId("week-summary");
    expect(within(summary).getByText("Meals logged")).toBeInTheDocument();
    expect(within(summary).getByText("2")).toBeInTheDocument();
    expect(within(summary).getByText("50%")).toBeInTheDocument();
  });

  it("adds a meal: slot, food and face in one sheet, stamps today, and Undo in the toast takes it back", async () => {
    seed({ profile: profile() });
    renderWith(<JournalScreen />);
    await screen.findByRole("heading", { level: 1, name: "Journal" });
    // Zero state: a composed welcome with one action, not a dashboard of zeros.
    const welcome = screen.getByTestId("journal-welcome");
    expect(within(welcome).getByRole("heading", { name: "Milo's food story starts with one meal" })).toBeInTheDocument();
    expect(screen.queryByTestId("week-summary")).not.toBeInTheDocument();

    fireEvent.click(within(welcome).getByRole("button", { name: "Log the first meal" }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByRole("radio", { name: "Breakfast" })).toHaveAttribute("aria-checked", "true");

    fireEvent.click(within(sheet).getByRole("radio", { name: "Extra" }));
    const foods = within(sheet).getByRole("group", { name: "Foods" });
    fireEvent.click(within(foods).getByRole("button", { name: /^banana/i }));
    expect(within(foods).getByRole("button", { name: /^banana/i })).toHaveAttribute("aria-pressed", "true");
    expect(within(sheet).getByRole("button", { name: /Remove banana/i })).toBeInTheDocument();
    expect(within(sheet).getByRole("button", { name: /Add meal/ })).toBeDisabled();

    fireEvent.click(within(sheet).getByRole("radio", { name: "Loved it" }));
    expect(within(sheet).getByRole("radio", { name: "Loved it" })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(within(sheet).getByRole("button", { name: /Add meal/ }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(persisted().logs).toHaveLength(1));
    expect(persisted().logs[0]).toMatchObject({ date: "2026-11-26", mealSlot: "extra", foodIds: ["banana"], amount: "loved", reaction: false });
    expect(within(todayColumn()).getByText("+extra")).toBeInTheDocument();
    expect(within(screen.getByTestId("week-summary")).getByText("1")).toBeInTheDocument();

    expect(within(toast()).getByText("Extra logged")).toBeInTheDocument();
    expect(screen.queryByTestId("journal-welcome")).not.toBeInTheDocument();
    expect(screen.getByTestId("journal-hero")).toBeInTheDocument();
    fireEvent.click(within(toast()).getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(persisted().logs).toHaveLength(0));
  });

  it("a reaction in the add-meal sheet shows the emergency copy verbatim and puts the group on the avoid list", async () => {
    // A group never introduced: the reaction still marks it reacted (resolveAllergen upserts).
    seed({ profile: profile() });
    renderWith(<JournalScreen />);
    fireEvent.click(await screen.findByRole("button", { name: "Log the first meal" }));
    const sheet = await screen.findByRole("dialog");
    fireEvent.click(within(within(sheet).getByRole("group", { name: "Foods" })).getByRole("button", { name: /^egg$/i }));
    fireEvent.click(within(sheet).getByRole("radio", { name: "Not today" }));
    fireEvent.click(within(sheet).getByRole("switch", { name: "We saw a reaction" }));
    expect(within(sheet).getByText(EMERGENCY_COPY)).toBeInTheDocument();
    fireEvent.change(within(sheet).getByLabelText("Which allergen?"), { target: { value: "egg" } });
    fireEvent.click(within(sheet).getByRole("button", { name: /Add meal/ }));
    await waitFor(() => {
      expect(persisted().logs[0]).toMatchObject({ reaction: true, amount: "none" });
      expect(persisted().exposures.find((e) => e.group === "egg")).toMatchObject({ status: "reacted" });
      expect(persisted().profile?.allergenAvoid).toEqual(["egg"]);
    });
  });

  it("tapping a logged mark opens that entry; a new face saves", async () => {
    seed({
      profile: profile(),
      logs: [log({ date: "2026-11-24", mealSlot: "breakfast", recipeId: "omelette-fingers", foodIds: ["egg"], amount: "loved" })],
    });
    renderWith(<JournalScreen />);
    fireEvent.click(await screen.findByRole("button", { name: "Breakfast: Loved it, edit" }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByRole("heading", { name: "Edit meal" })).toBeInTheDocument();
    expect(within(sheet).getByText("Omelette fingers")).toBeInTheDocument();

    fireEvent.click(within(sheet).getByRole("radio", { name: "Ate some" }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await screen.findByRole("button", { name: "Breakfast: Ate some, edit" })).toBeInTheDocument();
    expect(persisted().logs[0].amount).toBe("some");
  });

  it("the day sheet lists entries; removing one is immediate with Undo", async () => {
    seed({
      profile: profile(),
      logs: [log({ date: "2026-11-24", mealSlot: "lunch", foodIds: ["banana"], amount: "loved", note: "ate it all" })],
    });
    renderWith(<JournalScreen />);
    fireEvent.click(await screen.findByRole("button", { name: "Tue, Nov 24: 1 meal logged" }));
    const day = await screen.findByRole("dialog");
    expect(within(day).getByRole("heading", { name: "Tuesday, November 24" })).toBeInTheDocument();
    expect(within(day).getByText("ate it all")).toBeInTheDocument();
    fireEvent.click(within(day).getByRole("button", { name: "Remove entry" }));
    await waitFor(() => expect(persisted().logs).toHaveLength(0));
    fireEvent.click(within(toast()).getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(persisted().logs).toHaveLength(1));
    expect(persisted().logs[0]).toMatchObject({ date: "2026-11-24", mealSlot: "lunch", foodIds: ["banana"], amount: "loved", note: "ate it all" });
  });

  it("an empty day opens on 'Nothing logged' with a way to add a meal", async () => {
    seed({ profile: profile() });
    renderWith(<JournalScreen />);
    fireEvent.click(await screen.findByRole("button", { name: "Mon, Nov 23: nothing logged" }));
    const day = await screen.findByRole("dialog");
    expect(within(day).getByText("Nothing logged")).toBeInTheDocument();
    fireEvent.click(within(day).getByRole("button", { name: "Add a meal" }));
    await waitFor(() => expect(within(dialog()).getByRole("heading", { name: "Add a meal" })).toBeInTheDocument());
    expect(within(dialog()).getByText("Monday, November 23")).toBeInTheDocument();
  });

  it("opens the pediatrician summary for everyone (safety is never paywalled) and prints", async () => {
    const print = vi.fn();
    window.print = print;
    // A FREE user: the summary must open, no paywall.
    seed({ profile: profile({ allergenAvoid: ["milk"] }) });
    renderWith(<JournalScreen />);
    await screen.findByRole("heading", { level: 1, name: "Journal" });
    fireEvent.click(screen.getByRole("button", { name: /Pediatrician summary/ }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).queryByText(/is part of Pro/)).not.toBeInTheDocument();
    expect(await within(sheet).findByText("Milo · 6 months · First Tastes")).toBeInTheDocument();
    expect(within(sheet).getByText("Milk (dairy)")).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole("button", { name: /Print or save as PDF/ }));
    expect(print).toHaveBeenCalledTimes(1);
    expect(trackSpy).toHaveBeenCalledWith("pediatrician_summary_opened");
    expect(trackSpy).toHaveBeenCalledWith("print", { what: "pediatrician_summary" });
  });

  it("surfaces a pending first-taste verdict in the notes and clears it in one tap", async () => {
    seed({ profile: profile(), exposures: [{ group: "egg", status: "observing", firstTriedDate: "2026-11-24" }] });
    renderWith(<JournalScreen />);
    const notes = await screen.findByRole("region", { name: "Notes" });
    fireEvent.click(within(notes).getByRole("button", { name: "How did it go?" }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByRole("heading", { name: "How did egg go?" })).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole("button", { name: "All good, clear egg" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await screen.findByText("Egg cleared Thursday. Keeping it in rotation 2–3× a week.")).toBeInTheDocument();
    expect(persisted().exposures[0]).toMatchObject({ group: "egg", status: "cleared", resolvedAt: "2026-11-26" });
    expect(screen.getByText(/1 cleared/)).toBeInTheDocument();
  });

  it("shows what was learned from the logs with an Undo per entry", async () => {
    seed({ profile: profile(), learned: [{ id: "l1", foodId: "banana", kind: "like", date: "2026-11-26" }] });
    renderWith(<JournalScreen />);
    const learned = await screen.findByTestId("learned-card");
    expect(within(learned).getByText(/is a keeper/)).toBeInTheDocument();
    fireEvent.click(within(learned).getByRole("button", { name: /^Undo/ }));
    await waitFor(() => expect(screen.queryByTestId("learned-card")).not.toBeInTheDocument());
  });
});

// ===== Allergens =====

describe("AllergensScreen", () => {
  it("shows Next up: Peanut as the hero, the ring and the Big-9 list; starting it moves it to watching", async () => {
    seed({ profile: profile() });
    renderWith(<AllergensScreen />);
    // Forward-looking, never "0 of 9": the ring says what is next.
    expect(await screen.findByRole("img", { name: /^Peanut is next/ })).toBeInTheDocument();
    expect(screen.queryByText(/0 of 9|0 cleared/)).not.toBeInTheDocument();
    const grid = screen.getByRole("list", { name: "The Big 9 allergens" });
    expect(within(grid).getAllByRole("listitem")).toHaveLength(9);
    expect(within(grid).getByRole("button", { name: "Peanut: Not yet" })).toBeInTheDocument();

    const nextUp = screen.getByTestId("next-up");
    expect(within(nextUp).getByRole("heading", { name: "Next up: Peanut" })).toBeInTheDocument();
    // How to serve it: the food's safety rule, verbatim, and no invented recipe.
    expect(within(nextUp).getByText(/Never give whole nuts or thick peanut butter globs before 4 years/)).toBeInTheDocument();
    expect(within(nextUp).queryByRole("link", { name: /recipe|oatmeal/i })).not.toBeInTheDocument();
    // One "Mark first taste" affordance on the page.
    expect(screen.getAllByRole("button", { name: /Mark first taste/ })).toHaveLength(1);

    fireEvent.click(within(nextUp).getByRole("button", { name: "Mark first taste today" }));
    expect(await within(grid).findByRole("button", { name: /^Peanut: \d+ days? left$/ })).toBeInTheDocument();
    expect(within(screen.getByTestId("next-up")).getByRole("heading", { name: /^Peanut: \d+ days? left$/ })).toBeInTheDocument();
    expect(persisted().exposures[0]).toMatchObject({ group: "peanut", status: "observing", firstTriedDate: "2026-11-26" });
    expect(trackSpy).toHaveBeenCalledWith("allergen_introduced", { group: "peanut" });
  });

  it("honors the pediatrician's order for Next up, with Undo back to the evidence order", async () => {
    seed({ profile: profile() });
    renderWith(<AllergensScreen />);
    const override = await screen.findByTestId("order-override");
    fireEvent.change(within(override).getByLabelText("Pediatrician said a different group first?"), { target: { value: "egg" } });
    expect(await within(screen.getByTestId("next-up")).findByRole("heading", { name: "Next up: Egg" })).toBeInTheDocument();
    expect(within(screen.getByTestId("next-up")).getByRole("link", { name: "Omelette fingers" })).toHaveAttribute("href", "/recipes/omelette-fingers");
    expect(persisted().allergenOrder?.[0]).toBe("egg");
    expect(screen.getByTestId("order-line")).toHaveTextContent(/^Order: Egg, Peanut/);
    fireEvent.click(within(screen.getByTestId("order-override")).getByRole("button", { name: "Undo" }));
    expect(await within(screen.getByTestId("next-up")).findByRole("heading", { name: "Next up: Peanut" })).toBeInTheDocument();
  });

  it("shows the full 14-day introduction plan to everyone, with no paywall", async () => {
    seed({ profile: profile() });
    renderWith(<AllergensScreen />);
    const scheduler = await screen.findByTestId("scheduler");
    expect(within(scheduler).getAllByRole("listitem")).toHaveLength(14);
    expect(within(scheduler).getByText("New: Peanut")).toBeInTheDocument();
    // Thu Nov 26 + 14 days crosses into December: both months are marked.
    expect([...scheduler.querySelectorAll("li[aria-hidden]")].map((li) => li.textContent)).toEqual(["November", "December"]);
    expect(screen.queryByText(/Pro\b/)).not.toBeInTheDocument();
  });

  it("logging a reaction shows the emergency copy, marks the group reacted and adds it to the avoid list", async () => {
    seed({ profile: profile(), exposures: [{ group: "egg", status: "observing", firstTriedDate: "2026-11-24" }] });
    renderWith(<AllergensScreen />);
    fireEvent.click(await within(await screen.findByTestId("next-up")).findByRole("button", { name: "There was a reaction" }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByRole("alert")).toHaveTextContent(EMERGENCY_COPY);
    fireEvent.change(within(sheet).getByLabelText(/What happened with egg/), { target: { value: "hives on cheeks" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "Mark egg as reacted" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await screen.findByRole("button", { name: "Egg: Reacted" })).toBeInTheDocument();
    await waitFor(() => {
      expect(persisted().exposures[0]).toMatchObject({ group: "egg", status: "reacted", note: "hives on cheeks" });
      expect(trackSpy).toHaveBeenCalledWith("reaction_marked", { group: "egg" });
      expect(persisted().profile?.allergenAvoid).toEqual(["egg"]);
    });
  });

  it("the group sheet introduces an untried group, and blocks a second one while another is being watched", async () => {
    seed({ profile: profile() });
    renderWith(<AllergensScreen />);
    fireEvent.click(await screen.findByRole("button", { name: "Milk: Not yet" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Start milk today" }));
    await waitFor(() => expect(persisted().exposures[0]).toMatchObject({ group: "milk", status: "observing" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: "Soy: Not yet" }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText(/Finish watching milk first/)).toBeInTheDocument();
    expect(within(sheet).getByRole("button", { name: "Start soy today" })).toBeDisabled();
  });

  it("clearing a reaction asks for a confirm that explains the implication, then restores the group", async () => {
    seed({
      profile: profile({ allergenAvoid: ["egg"] }),
      exposures: [{ group: "egg", status: "reacted", firstTriedDate: "2026-11-24", resolvedAt: "2026-11-25", note: "hives" }],
    });
    renderWith(<AllergensScreen />);
    fireEvent.click(await screen.findByRole("button", { name: "Egg: Reacted" }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText("hives")).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole("button", { name: "Clear reaction…" }));
    expect(within(dialog()).getByText(/Clearing the reaction puts egg back on the table/)).toBeInTheDocument();
    fireEvent.click(within(dialog()).getByRole("button", { name: "Yes, clear it" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await screen.findByRole("button", { name: "Egg: Cleared" })).toBeInTheDocument();
    await waitFor(() => {
      expect(persisted().exposures[0]).toMatchObject({ group: "egg", status: "cleared" });
      expect(persisted().profile?.allergenAvoid).toEqual([]);
    });
  });
});
