import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EMERGENCY_COPY, LogSheet, type LogSheetProps } from "@/components/today/log-sheet";
import { AppStateProvider, useApp } from "@/lib/app-state";
import { RECIPES } from "@/data/recipes";
import { foodsInRecipe } from "@/lib/domain/tracking";

const RECIPE_ID = RECIPES[0].id;

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

// Read the call through the shared app-state context object.
const logMealSpy = vi.fn();

function Probe() {
  const app = useApp();
  useEffect(() => {
    logMealSpy.mockImplementation(app.logMeal);
    app.logMeal = logMealSpy;
  }, [app]);
  return null;
}

function renderSheet(props?: Partial<LogSheetProps>) {
  return render(
    <AppStateProvider>
      <Probe />
      <LogSheet open slot="lunch" date="2026-11-24" recipeId={RECIPE_ID} presetAmount="loved" onClose={vi.fn()} {...props} />
    </AppStateProvider>,
  );
}

describe("LogSheet", () => {
  afterEach(() => logMealSpy.mockClear());

  it("asks about the meal and saves via logMeal with the right fields", async () => {
    renderSheet();
    expect(await screen.findByRole("dialog", { name: "How did lunch go?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Loved it" })).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "Ate some" }));
    fireEvent.change(screen.getByLabelText(/Note/), { target: { value: "  Spat out the peas " } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(logMealSpy).toHaveBeenCalledTimes(1);
    expect(logMealSpy).toHaveBeenCalledWith({
      date: "2026-11-24",
      mealSlot: "lunch",
      recipeId: RECIPE_ID,
      foodIds: foodsInRecipe(RECIPE_ID, []),
      amount: "some",
      reaction: false,
      reactionNote: undefined,
      note: "Spat out the peas",
    });
    expect(await screen.findByText("Logged: ate some.")).toBeInTheDocument();
  });

  it("shows the emergency copy verbatim with its source when a reaction is flagged, and keeps it after saving", async () => {
    renderSheet();
    fireEvent.click(await screen.findByRole("switch", { name: /Any reaction after this meal/ }));

    expect(screen.getByText(EMERGENCY_COPY)).toBeVisible();
    expect(EMERGENCY_COPY).toBe(
      "If your baby shows signs of a serious reaction — swelling, difficulty breathing, repeated vomiting — call emergency services now.",
    );
    expect(screen.getByText("AAP")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("What did you notice?"), { target: { value: "rash on cheeks" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(logMealSpy).toHaveBeenCalledWith(expect.objectContaining({ reaction: true, reactionNote: "rash on cheeks" }));
    expect(await screen.findByRole("dialog", { name: "Reaction logged" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(EMERGENCY_COPY);
    expect(screen.getByRole("link", { name: "Open the allergen map" })).toHaveAttribute("href", "/allergens");
    expect(screen.getByRole("button", { name: "Done" })).toBeInTheDocument();
  });
});
