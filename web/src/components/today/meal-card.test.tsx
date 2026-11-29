import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { MealCard } from "@/components/today/meal-card";
import { RECIPES } from "@/data/recipes";
import type { MealLog, PlanPick } from "@/lib/domain/types";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

// Data-agnostic: any library recipe, nudged to be quick and iron-rich.
const RECIPE = { ...RECIPES[0], prepMin: 2, cookMin: 5, tags: [...RECIPES[0].tags, "iron-rich"] };
const SAFETY_NOTE = "Thinned peanut butter only — never straight from a spoon.";
const PICK: PlanPick = {
  recipeId: RECIPE.id,
  reason: "An iron-rich first taste of peanut, and you have everything for it.",
  safetyNotes: [SAFETY_NOTE],
  introducesAllergen: "peanut",
};
const LOG: MealLog = {
  id: "log-1",
  date: "2026-11-24",
  mealSlot: "lunch",
  recipeId: RECIPE.id,
  foodIds: [],
  amount: "some",
  reaction: false,
  createdAt: "2026-11-24T12:00:00.000Z",
};

describe("MealCard hero", () => {
  it("answers first: slot and minutes (no clock window), recipe, why, badges, and one safety callout verbatim", () => {
    render(<MealCard slot="breakfast" date="2026-11-24" pick={PICK} recipe={RECIPE} state="next" units="us" onLog={vi.fn()} />);
    expect(screen.getByText("Up next")).toBeVisible();
    expect(screen.getByText((_, el) => el?.tagName === "SPAN" && el.textContent === ` · Breakfast · ${RECIPE.prepMin + RECIPE.cookMin} min`)).toBeVisible();
    expect(screen.queryByText("7am–10am")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: RECIPE.name })).toBeVisible();
    expect(screen.getByText(PICK.reason)).toBeVisible();
    expect(screen.getByText("Iron-rich")).toBeVisible();
    expect(screen.getByText("First peanut taste")).toBeVisible();
    const notes = screen.getByRole("group", { name: "Safety notes" });
    expect(within(notes).getByText(SAFETY_NOTE)).toBeVisible();
  });

  it("merges safety notes: one callout for the most urgent, the rest as verbatim lines, duplicates once", () => {
    const tip = "Serve it warm, not hot.";
    const hazard = "Cut grapes lengthwise: whole grapes are a choking hazard.";
    const pick = { ...PICK, safetyNotes: [tip, hazard, tip, "First peanut taste: start small early in the day."] };
    const { container } = render(<MealCard slot="lunch" date="2026-11-24" pick={pick} recipe={RECIPE} state="next" units="us" onLog={vi.fn()} />);
    const notes = screen.getByRole("group", { name: "Safety notes" });
    // exactly one Callout (the hazard), everything else is a plain line
    expect(container.querySelectorAll('[role="group"][aria-label="Safety notes"] > div')).toHaveLength(1);
    expect(notes.firstElementChild).toHaveTextContent(hazard);
    expect(within(notes).getAllByText(tip)).toHaveLength(1);
    expect(within(notes).getByText("First peanut taste: start small early in the day.")).toBeVisible();
  });

  it("has one primary 'How to make it' into cook mode, and a Shuffle for another safe recipe", () => {
    const onSwap = vi.fn();
    render(<MealCard slot="dinner" date="2026-11-24" pick={PICK} recipe={RECIPE} state="upcoming" units="us" onLog={vi.fn()} onSwap={onSwap} />);
    expect(screen.getByRole("link", { name: "How to make it" })).toHaveAttribute("href", `/cook/${RECIPE.id}?slot=dinner&date=2026-11-24`);
    fireEvent.click(screen.getByRole("button", { name: "Shuffle dinner: pick another safe recipe" }));
    expect(onSwap).toHaveBeenCalledTimes(1);
  });

  it("logs in one tap from the log row, whatever the time of day", () => {
    const onLog = vi.fn();
    render(<MealCard slot="dinner" date="2999-01-01" pick={PICK} recipe={RECIPE} state="upcoming" units="us" onLog={onLog} />);
    expect(screen.getByText("How did it go?")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Loved it" }));
    expect(onLog).toHaveBeenCalledWith("loved");
    fireEvent.click(screen.getByRole("button", { name: "Not today" }));
    expect(onLog).toHaveBeenCalledWith("none");
  });

  it("shows the logged answer, offers a note, a reaction for a first taste, and the next meal", () => {
    const onAddNote = vi.fn();
    const onNext = vi.fn();
    render(
      <MealCard
        slot="lunch"
        date="2026-11-24"
        pick={PICK}
        recipe={RECIPE}
        state="logged"
        units="us"
        onLog={vi.fn()}
        currentLog={LOG}
        onAddNote={onAddNote}
        nextSlot="snack"
        onNext={onNext}
      />,
    );
    expect(screen.getByText("Tap to change")).toBeVisible();
    expect(screen.getByRole("button", { name: "Ate some" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Loved it" })).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(screen.getByRole("button", { name: "Add a note" }));
    fireEvent.click(screen.getByRole("button", { name: "Log a reaction" }));
    expect(onAddNote).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole("button", { name: "Next: snack" }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it("offers a shuffle when the parent marked the meal not for today", () => {
    const onSwap = vi.fn();
    render(<MealCard slot="lunch" date="2026-11-24" pick={PICK} recipe={RECIPE} state="next" units="us" onLog={vi.fn()} onSwap={onSwap} rejected />);
    expect(screen.getByText("Marked not for today")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Shuffle" }));
    expect(onSwap).toHaveBeenCalledTimes(1);
  });

  it("labels a missed meal plainly rather than as 'earlier'", () => {
    render(<MealCard slot="dinner" date="2026-11-24" pick={PICK} recipe={RECIPE} state="missed" units="us" onLog={vi.fn()} />);
    expect(screen.getByText("Not logged yet")).toBeVisible();
  });

  it("shows the empty reason verbatim with a 'Loosen filters' way out", () => {
    const reason = "No snack fits your vegan + no-nuts rules at 7 months.";
    render(<MealCard slot="snack" date="2026-11-24" pick={null} recipe={null} state="upcoming" units="us" onLog={vi.fn()} emptyReason={reason} />);
    expect(screen.getByText(reason)).toBeVisible();
    expect(screen.getByRole("link", { name: "Loosen filters" })).toHaveAttribute("href", "/me");
  });
});

describe("MealCard row", () => {
  it("is one target that focuses the meal, keeps the safety note verbatim and shows the log", () => {
    const onSelect = vi.fn();
    render(
      <MealCard variant="row" slot="lunch" date="2026-11-24" pick={PICK} recipe={RECIPE} state="logged" units="us" onLog={vi.fn()} currentLog={LOG} onSelect={onSelect} />,
    );
    const row = screen.getByRole("button", { name: (name) => name.includes(RECIPE.name) });
    expect(within(row).getByText("Ate some")).toBeVisible();
    // Safety notes sit under the row at full width, as a warn Callout, never inside the button.
    const notes = screen.getByRole("group", { name: "Safety notes" });
    expect(within(notes).getByText(SAFETY_NOTE)).toBeVisible();
    expect(row).not.toContainElement(notes);
    expect(within(row).queryByText(/am–|pm–/)).not.toBeInTheDocument();
    // Each meta item stays whole: no separator dangling at a line end.
    expect(within(row).getByText("Lunch").className).toContain("whitespace-nowrap");
    fireEvent.click(row);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});
