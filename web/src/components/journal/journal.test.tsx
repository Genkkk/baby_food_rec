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
vi.mock("@/components/food-art/log-face", () => ({ LogFace: ({ amount }: { amount: string }) => <span data-face={amount} /> }));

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
const proEntitlement = { tier: "pro" as const, since: "2026-11-20", plan: "trial" as const, expiresAt: "2026-12-20" };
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

describe("Progress header", () => {
  it("is one destination: a Meals | Allergens switch that navigates between the routes", async () => {
    seed({ profile: profile() });
    renderWith(<JournalScreen />);
    expect(await screen.findByRole("heading", { level: 1, name: "Progress" })).toBeInTheDocument();
    const sw = screen.getByRole("radiogroup", { name: "Progress view" });
    expect(within(sw).getByRole("radio", { name: "Meals" })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(within(sw).getByRole("radio", { name: "Allergens" }));
    expect(push).toHaveBeenCalledWith("/allergens");
    cleanup();

    seed({ profile: profile() });
    renderWith(<AllergensScreen />);
    const sw2 = await screen.findByRole("radiogroup", { name: "Progress view" });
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
        log({ date: "2026-11-24", mealSlot: "breakfast", recipeId: "peanut-oatmeal", foodIds: ["oatmeal-infant", "peanut-butter"], amount: "loved" }),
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
    await screen.findByRole("heading", { level: 1, name: "Progress" });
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
    fireEvent.click(within(within(sheet).getByRole("group", { name: "Foods" })).getByRole("button", { name: /^egg/i }));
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
      logs: [log({ date: "2026-11-24", mealSlot: "breakfast", recipeId: "peanut-oatmeal", foodIds: ["oatmeal-infant", "peanut-butter"], amount: "loved" })],
    });
    renderWith(<JournalScreen />);
    fireEvent.click(await screen.findByRole("button", { name: "Breakfast: Loved it, edit" }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByRole("heading", { name: "Edit meal" })).toBeInTheDocument();
    expect(within(sheet).getByText("Peanut butter oatmeal (first peanut taste)")).toBeInTheDocument();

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
    await screen.findByRole("heading", { level: 1, name: "Progress" });
    fireEvent.click(screen.getByRole("button", { name: /Pediatrician summary/ }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).queryByText(/is part of Pro/)).not.toBeInTheDocument();
    expect(await within(sheet).findByText("Milo · 6 months · First Tastes")).toBeInTheDocument();
    expect(within(sheet).getByText("Milk (dairy)")).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole("button", { name: /Print or save as PDF/ }));
    expect(print).toHaveBeenCalledTimes(1);
  });

  it("surfaces a pending first-taste verdict in Pip's notes and clears it in one tap", async () => {
    seed({ profile: profile(), exposures: [{ group: "egg", status: "observing", firstTriedDate: "2026-11-24" }] });
    renderWith(<JournalScreen />);
    const notes = await screen.findByRole("region", { name: "Pip's notes" });
    fireEvent.click(within(notes).getByRole("button", { name: "Tell Pip how it went" }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByRole("heading", { name: "How did egg go?" })).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole("button", { name: "All good, clear egg" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await screen.findByText("Egg cleared Thursday. Keeping it in rotation 2–3× a week.")).toBeInTheDocument();
    expect(persisted().exposures[0]).toMatchObject({ group: "egg", status: "cleared", resolvedAt: "2026-11-26" });
    expect(screen.getByText(/1 cleared/)).toBeInTheDocument();
  });

  it("shows what Pip learned with an Undo per entry", async () => {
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
  it("shows the Big-9 ring, the 3×3 map and Next up: Peanut with its recipe; starting it moves it to watching", async () => {
    seed({ profile: profile() });
    renderWith(<AllergensScreen />);
    expect(await screen.findByRole("img", { name: /^0 of 9 allergen groups cleared/ })).toBeInTheDocument();
    const grid = screen.getByRole("list", { name: "The Big 9 allergens" });
    expect(within(grid).getAllByRole("listitem")).toHaveLength(9);
    expect(within(grid).getByRole("button", { name: "Peanut: Not yet" })).toBeInTheDocument();

    const nextUp = screen.getByTestId("next-up");
    expect(within(nextUp).getByRole("heading", { name: "Next up: Peanut" })).toBeInTheDocument();
    expect(within(nextUp).getByRole("link", { name: "See recipe" })).toHaveAttribute("href", "/recipes/peanut-oatmeal");

    fireEvent.click(within(nextUp).getByRole("button", { name: "Mark first taste today" }));
    expect(await within(grid).findByRole("button", { name: /^Peanut: \d+ days? left$/ })).toBeInTheDocument();
    expect(within(screen.getByTestId("next-up")).getByRole("heading", { name: /^Peanut: \d+ days? left$/ })).toBeInTheDocument();
    expect(persisted().exposures[0]).toMatchObject({ group: "peanut", status: "observing", firstTriedDate: "2026-11-26" });
  });

  it("honors the pediatrician's order for Next up, with Undo back to the evidence order", async () => {
    seed({ profile: profile() });
    renderWith(<AllergensScreen />);
    const override = await screen.findByTestId("order-override");
    fireEvent.change(within(override).getByLabelText("Pediatrician said a different group first?"), { target: { value: "egg" } });
    expect(await within(screen.getByTestId("next-up")).findByRole("heading", { name: "Next up: Egg" })).toBeInTheDocument();
    expect(persisted().allergenOrder?.[0]).toBe("egg");
    expect(screen.getByTestId("order-line")).toHaveTextContent(/^Order: Egg, Peanut/);
    fireEvent.click(within(screen.getByTestId("order-override")).getByRole("button", { name: "Undo" }));
    expect(await within(screen.getByTestId("next-up")).findByRole("heading", { name: "Next up: Peanut" })).toBeInTheDocument();
  });

  it("locks the 14-day scheduler behind Pro", async () => {
    seed({ profile: profile() });
    renderWith(<AllergensScreen />);
    const scheduler = await screen.findByTestId("scheduler");
    expect(within(scheduler).getAllByRole("listitem", { hidden: true })).toHaveLength(3 + 3); // 3 visible + 3 blurred preview rows
    fireEvent.click(within(scheduler).getByRole("button", { name: "Unlock with Pro" }));
    expect(await within(dialog()).findByText("The 14-day allergen scheduler is part of Pro")).toBeInTheDocument();
    expect(within(dialog()).getByRole("link", { name: "See Pro plans" })).toHaveAttribute("href", "/pricing");
    cleanup();

    seed({ profile: profile(), entitlement: proEntitlement });
    renderWith(<AllergensScreen />);
    expect(within(await screen.findByTestId("scheduler")).getAllByRole("listitem")).toHaveLength(14);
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
