import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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

// Mock the journal's art seam (./art) rather than pip-artist's files, so this
// suite runs before the SVG components land and never depends on glyph coverage.
vi.mock("@/components/journal/art", () => ({
  Pip: ({ mood }: { mood: string }) => <span data-testid="pip" data-mood={mood} />,
  FoodArt: ({ id }: { id: string }) => <span data-testid="food-art" data-id={id} />,
  MealArt: ({ recipeId }: { recipeId: string }) => <span data-testid="meal-art" data-id={recipeId} />,
  LogFace: ({ amount, selected, onClick }: { amount: string; selected?: boolean; onClick?: () => void }) =>
    onClick ? (
      <button type="button" aria-pressed={selected} onClick={onClick} data-face={amount} />
    ) : (
      <span role="img" aria-label={amount} data-face={amount} />
    ),
  MealSlotIcon: ({ slot }: { slot: string }) => <span data-slot={slot} />,
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode } & Record<string, unknown>) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

import { AppStateProvider, initialState, type TinyTableState } from "@/lib/app-state";
import type { AllergenExposure } from "@/lib/domain/types";
import { JournalScreen } from "@/components/journal/journal-screen";
import { AllergensScreen } from "@/components/journal/allergens/allergens-screen";
import { EMERGENCY_COPY } from "@/components/journal/reaction-notice";

// ---- fixtures ----

const KEY = "tinytable.state.v2";
/** Thursday 26 Nov 2026, noon local — the week under test is Mon 23 – Sun 29 Nov. */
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

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  window.localStorage.clear();
  seq = 0;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const dialog = () => screen.getByRole("dialog");
const todayColumn = () => document.querySelector('[role="column"][data-today]') as HTMLElement;

// ===== Journal =====

describe("JournalScreen", () => {
  it("renders the week strip with stamped faces, today ringed and future days locked", async () => {
    seed({
      profile: profile(),
      logs: [
        log({ date: "2026-11-24", mealSlot: "breakfast", recipeId: "peanut-oatmeal", foodIds: ["oatmeal-infant", "peanut-butter"], amount: "loved" }),
        log({ date: "2026-11-25", mealSlot: "lunch", foodIds: ["broccoli"], amount: "none", reaction: true, reactionNote: "hives" }),
      ],
    });
    render(
      <AppStateProvider>
        <JournalScreen />
      </AppStateProvider>,
    );
    expect(await screen.findByRole("heading", { name: "Journal" })).toBeInTheDocument();
    expect(screen.getAllByRole("column")).toHaveLength(7);
    expect(screen.getByRole("grid", { name: "This week" })).toBeInTheDocument();

    expect(todayColumn()).toHaveAttribute("aria-label", "Thu, Nov 26");
    expect(screen.getByRole("button", { name: "Breakfast: Loved it — edit" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lunch: Not today, reaction — edit" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Dinner: not logged" })).toHaveLength(7);
    expect(screen.getByRole("button", { name: "Fri, Nov 27 — upcoming" })).toBeDisabled();

    const summary = screen.getByTestId("week-summary");
    expect(within(summary).getByText("Meals logged")).toBeInTheDocument();
    expect(within(summary).getByText("2")).toBeInTheDocument();
    expect(within(summary).getByText("50%")).toBeInTheDocument();
  });

  it("adds a meal: slot, food and face in one sheet, then stamps today", async () => {
    seed({ profile: profile() });
    render(
      <AppStateProvider>
        <JournalScreen />
      </AppStateProvider>,
    );
    await screen.findByRole("heading", { name: "Journal" });
    expect(screen.getByText("Nothing logged this week")).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole("button", { name: "Add a meal" })[0]);
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByRole("radio", { name: "Breakfast" })).toHaveAttribute("aria-checked", "true");

    fireEvent.click(within(sheet).getByRole("radio", { name: "Extra" }));
    fireEvent.click(within(sheet).getByRole("button", { name: /banana/i }));
    expect(within(sheet).getByRole("button", { name: /banana/i })).toHaveAttribute("aria-pressed", "true");
    expect(within(sheet).getByRole("button", { name: /Add meal/ })).toBeDisabled();

    fireEvent.click(within(sheet).getByRole("radio", { name: "Loved it" }));
    expect(within(sheet).getByRole("radio", { name: "Loved it" })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(within(sheet).getByRole("button", { name: /Add meal/ }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(persisted().logs).toHaveLength(1));
    expect(persisted().logs[0]).toMatchObject({ date: "2026-11-26", mealSlot: "extra", foodIds: ["banana"], amount: "loved", reaction: false });
    expect(within(todayColumn()).getByText("+extra")).toBeInTheDocument();
    expect(within(screen.getByTestId("week-summary")).getByText("1")).toBeInTheDocument();
  });

  it("tapping a logged cell opens that entry; a new face saves", async () => {
    seed({
      profile: profile(),
      logs: [log({ date: "2026-11-24", mealSlot: "breakfast", recipeId: "peanut-oatmeal", foodIds: ["oatmeal-infant", "peanut-butter"], amount: "loved" })],
    });
    render(
      <AppStateProvider>
        <JournalScreen />
      </AppStateProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Breakfast: Loved it — edit" }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText("Edit meal")).toBeInTheDocument();
    expect(within(sheet).getByText("Peanut butter oatmeal (first peanut taste)")).toBeInTheDocument();

    fireEvent.click(within(sheet).getByRole("radio", { name: "Tried some" }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await screen.findByRole("button", { name: "Breakfast: Tried some — edit" })).toBeInTheDocument();
    expect(persisted().logs[0].amount).toBe("some");
  });

  it("an empty day opens on 'Nothing logged' with a way to add a meal", async () => {
    seed({ profile: profile() });
    render(
      <AppStateProvider>
        <JournalScreen />
      </AppStateProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Mon, Nov 23 — nothing logged" }));
    const day = await screen.findByRole("dialog");
    expect(within(day).getByText("Nothing logged")).toBeInTheDocument();
    fireEvent.click(within(day).getByRole("button", { name: "Add a meal" }));
    await waitFor(() => expect(screen.getAllByRole("dialog")).toHaveLength(1));
    expect(within(dialog()).getByText("Monday, November 23")).toBeInTheDocument();
  });

  it("keeps the pediatrician summary behind Pro, and prints for Pro", async () => {
    seed({ profile: profile() });
    render(
      <AppStateProvider>
        <JournalScreen />
      </AppStateProvider>,
    );
    await screen.findByRole("heading", { name: "Journal" });
    fireEvent.click(screen.getByRole("button", { name: /Pediatrician summary/ }));
    expect(await within(dialog()).findByText("The pediatrician summary is part of Pro")).toBeInTheDocument();
    expect(within(dialog()).getByRole("link", { name: "See Pro plans" })).toHaveAttribute("href", "/pricing");
    cleanup();
    window.localStorage.clear();

    const print = vi.fn();
    window.print = print;
    seed({ profile: profile({ allergenAvoid: ["milk"] }), entitlement: proEntitlement });
    render(
      <AppStateProvider>
        <JournalScreen />
      </AppStateProvider>,
    );
    await screen.findByRole("heading", { name: "Journal" });
    fireEvent.click(screen.getByRole("button", { name: /Pediatrician summary/ }));
    const sheet = await screen.findByRole("dialog");
    expect(await within(sheet).findByText("Milo · 6 months · First Tastes")).toBeInTheDocument();
    expect(within(sheet).getByText("Milk (dairy)")).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole("button", { name: /Print or save as PDF/ }));
    expect(print).toHaveBeenCalledTimes(1);
  });

  it("surfaces a pending first-taste verdict in Pip's notes and clears it in one tap", async () => {
    seed({ profile: profile(), exposures: [{ group: "egg", status: "observing", firstTriedDate: "2026-11-24" }] });
    render(
      <AppStateProvider>
        <JournalScreen />
      </AppStateProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Tell Pip how it went" }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText("How did egg go?")).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole("button", { name: /All good — clear egg/ }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await screen.findByText("Egg cleared Thursday — keeping it in rotation 2–3× a week.")).toBeInTheDocument();
    expect(persisted().exposures[0]).toMatchObject({ group: "egg", status: "cleared", resolvedAt: "2026-11-26" });
    expect(screen.getByText(/1 cleared/)).toBeInTheDocument();
  });
});

// ===== Allergens =====

describe("AllergensScreen", () => {
  it("shows the 3×3 map and Next up: Peanut with its spotlight recipe; starting it moves it to watching", async () => {
    seed({ profile: profile() });
    render(
      <AppStateProvider>
        <AllergensScreen />
      </AppStateProvider>,
    );
    expect(await screen.findByRole("heading", { name: "Allergen map" })).toBeInTheDocument();
    const grid = screen.getByRole("list", { name: "The Big 9 allergens" });
    expect(within(grid).getAllByRole("listitem")).toHaveLength(9);
    expect(within(grid).getByRole("button", { name: "Peanut: Not yet" })).toBeInTheDocument();

    const nextUp = screen.getByTestId("next-up");
    expect(within(nextUp).getByRole("heading", { name: "Next up: Peanut" })).toBeInTheDocument();
    expect(within(nextUp).getByRole("link", { name: "See recipe" })).toHaveAttribute("href", "/recipes/peanut-oatmeal");

    fireEvent.click(within(nextUp).getByRole("button", { name: "Mark first taste today" }));
    expect(await within(grid).findByRole("button", { name: /^Peanut: \d+ days? left$/ })).toBeInTheDocument();
    expect(within(screen.getByTestId("next-up")).getByRole("heading", { name: /^Peanut — / })).toBeInTheDocument();
    expect(persisted().exposures[0]).toMatchObject({ group: "peanut", status: "observing", firstTriedDate: "2026-11-26" });
  });

  it("locks the 14-day scheduler behind Pro", async () => {
    seed({ profile: profile() });
    render(
      <AppStateProvider>
        <AllergensScreen />
      </AppStateProvider>,
    );
    await screen.findByRole("heading", { name: "Allergen map" });
    const scheduler = screen.getByTestId("scheduler");
    expect(within(scheduler).getAllByRole("listitem", { hidden: true })).toHaveLength(3 + 3); // 3 visible + 3 blurred preview rows
    fireEvent.click(within(scheduler).getByRole("button", { name: "Unlock with Pro" }));
    expect(await within(dialog()).findByText("The 14-day allergen scheduler is part of Pro")).toBeInTheDocument();
    cleanup();

    seed({ profile: profile(), entitlement: proEntitlement });
    render(
      <AppStateProvider>
        <AllergensScreen />
      </AppStateProvider>,
    );
    await screen.findByRole("heading", { name: "Allergen map" });
    expect(within(screen.getByTestId("scheduler")).getAllByRole("listitem")).toHaveLength(14);
  });

  it("logging a reaction shows the emergency copy, marks the group reacted and adds it to the avoid list", async () => {
    seed({ profile: profile(), exposures: [{ group: "egg", status: "observing", firstTriedDate: "2026-11-24" }] });
    render(
      <AppStateProvider>
        <AllergensScreen />
      </AppStateProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "There was a reaction" }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText(EMERGENCY_COPY)).toBeInTheDocument();
    fireEvent.change(within(sheet).getByLabelText(/What happened with egg/), { target: { value: "hives on cheeks" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "Mark egg as reacted" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await screen.findByRole("button", { name: "Egg: Reacted" })).toBeInTheDocument();
    await waitFor(() => {
      expect(persisted().exposures[0]).toMatchObject({ group: "egg", status: "reacted", note: "hives on cheeks" });
      expect(persisted().profile?.allergenAvoid).toEqual(["egg"]);
    });
  });

  it("clearing a reaction asks for a confirm that explains the implication, then restores the group", async () => {
    seed({
      profile: profile({ allergenAvoid: ["egg"] }),
      exposures: [{ group: "egg", status: "reacted", firstTriedDate: "2026-11-24", resolvedAt: "2026-11-25", note: "hives" }],
    });
    render(
      <AppStateProvider>
        <AllergensScreen />
      </AppStateProvider>,
    );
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
