import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { useEffect } from "react";
import { afterEach, vi, describe, expect, it } from "vitest";
import { LogSheet, type LogSheetProps } from "@/components/today/log-sheet";
import { AppStateProvider, useApp } from "@/lib/app-state";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

// jsdom here has no working localStorage, so the assertion reads the call
// through the shared app-state context object instead of persisted state.
const logMealSpy = vi.fn();

/** Replaces ctx.logMeal with a recording-but-real wrapper on the shared context object. */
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
      <LogSheet
        open
        slot="lunch"
        date="2026-11-24"
        recipeId="sweet-potato-puree"
        presetAmount="loved"
        onClose={vi.fn()}
        {...props}
      />
    </AppStateProvider>,
  );
}

describe("LogSheet", () => {
  afterEach(() => {
    cleanup();
    logMealSpy.mockClear();
  });

  it("saves via logMeal with the right fields", () => {
    renderSheet();

    // preset amount preselects the face
    expect(screen.getByRole("button", { name: "Loved it" })).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(logMealSpy).toHaveBeenCalledTimes(1);
    expect(logMealSpy).toHaveBeenCalledWith({
      date: "2026-11-24",
      mealSlot: "lunch",
      recipeId: "sweet-potato-puree",
      foodIds: ["sweet-potato", "olive-oil"],
      amount: "loved",
      reaction: false,
      reactionNote: undefined,
      note: undefined,
    });
  });

  it("shows the emergency copy when the reaction toggle is on", () => {
    renderSheet();

    fireEvent.click(screen.getByRole("switch"));

    expect(
      screen.getByText(
        "If your baby shows signs of a serious reaction — swelling, difficulty breathing, repeated vomiting — call emergency services now.",
      ),
    ).toBeVisible();
    expect(screen.getByLabelText("What did you notice?")).toBeInTheDocument();
    expect(screen.getByText("AAP")).toBeInTheDocument();
  });
});
