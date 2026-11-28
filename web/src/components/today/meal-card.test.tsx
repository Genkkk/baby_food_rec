import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, vi, describe, expect, it, beforeEach } from "vitest";
import { MealCard } from "@/components/today/meal-card";
import { RECIPES } from "@/data/recipes";
import type { MealLog, PlanPick } from "@/lib/domain/types";

// next/link renders as a plain anchor in tests (no router context here).
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const RECIPE = RECIPES.find((r) => r.id === "peanut-oatmeal")!;
const SAFETY_NOTE = "Thinned peanut butter only — never straight from a spoon.";
const PICK: PlanPick = {
  recipeId: RECIPE.id,
  reason: "An iron-rich first taste of peanut — you have everything for it.",
  safetyNotes: [SAFETY_NOTE],
  introducesAllergen: "peanut",
};

describe("MealCard", () => {
  afterEach(cleanup);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the slot, recipe, Pip’s reason and the badges", () => {
    render(
      <MealCard
        slot="breakfast"
        date="2026-11-24"
        pick={PICK}
        recipe={RECIPE}
        state="upcoming"
        units="us"
        onLog={vi.fn()}
      />,
    );

    // slot chip: label + window
    expect(screen.getByText("Breakfast")).toBeVisible();
    expect(screen.getByText("7am–10am")).toBeVisible();

    // recipe name + Pip's reason
    expect(screen.getByText(RECIPE.name)).toBeVisible();
    expect(screen.getByText(PICK.reason)).toBeVisible();

    // badges: first taste (peanut) + iron-rich + quick time (2 + 5 = 7 min)
    expect(screen.getByText("First peanut taste")).toBeVisible();
    expect(screen.getByText("Iron-rich")).toBeVisible();
    // the chip splits “7” and “min” across nodes, so match on textContent
    expect(screen.getByText((_, el) => el?.textContent === "7 min")).toBeVisible();

    // safety note renders verbatim, with the full text as the title attr
    expect(screen.getByText(SAFETY_NOTE)).toBeVisible();
    expect(screen.getByTitle(SAFETY_NOTE)).toBeInTheDocument();
  });

  it("shows the log faces once the slot’s window has arrived and calls onLog", () => {
    // A past date always counts as "arrived", keeping the test time-of-day safe.
    const onLog = vi.fn();
    const log: MealLog = {
      id: "log-1",
      date: "2020-01-01",
      mealSlot: "lunch",
      recipeId: RECIPE.id,
      foodIds: [],
      amount: "some",
      reaction: false,
      createdAt: "2020-01-01T12:00:00.000Z",
    };
    render(
      <MealCard
        slot="lunch"
        date="2020-01-01"
        pick={PICK}
        recipe={RECIPE}
        state="logged"
        units="us"
        onLog={onLog}
        currentLog={log}
      />,
    );

    const tried = screen.getByRole("button", { name: "Tried some" });
    expect(tried).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Loved it" })).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(screen.getByRole("button", { name: "Not today" }));
    expect(onLog).toHaveBeenCalledWith("none");
    fireEvent.click(screen.getByRole("button", { name: "Loved it" }));
    expect(onLog).toHaveBeenCalledWith("loved");
  });

  it("offers “How to make” + “Swap” before the window opens", () => {
    render(
      <MealCard
        slot="dinner"
        date="2999-01-01"
        pick={PICK}
        recipe={RECIPE}
        state="upcoming"
        units="us"
        onLog={vi.fn()}
      />,
    );

    expect(screen.getByRole("link", { name: "How to make" })).toHaveAttribute(
      "href",
      "/cook/peanut-oatmeal?slot=dinner&date=2999-01-01",
    );
    expect(screen.getByRole("button", { name: "Swap" })).toBeInTheDocument();
  });

  it("shows the empty reason verbatim with a “Loosen filters” way out", () => {
    const reason = "No snack fits your vegan + no-nuts rules at 7 months.";
    render(
      <MealCard
        slot="snack"
        date="2026-11-24"
        pick={null}
        recipe={null}
        state="upcoming"
        units="us"
        onLog={vi.fn()}
        emptyReason={reason}
      />,
    );

    expect(screen.getByText(reason)).toBeVisible();
    const link = screen.getByRole("link", { name: "Loosen filters" });
    expect(link).toHaveAttribute("href", "/me");
  });

  it("row variant keeps the contract: verbatim safety note, faces once arrived", () => {
    const onLog = vi.fn();
    render(
      <MealCard
        variant="row"
        slot="snack"
        date="2020-01-01"
        pick={PICK}
        recipe={RECIPE}
        state="missed"
        units="us"
        onLog={onLog}
      />,
    );
    expect(screen.getByText(RECIPE.name)).toBeVisible();
    expect(screen.getByText(SAFETY_NOTE)).toBeVisible();
    expect(screen.getByTitle(SAFETY_NOTE)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Loved it" }));
    expect(onLog).toHaveBeenCalledWith("loved");
  });
});
