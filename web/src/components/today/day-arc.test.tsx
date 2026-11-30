import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DayTimeline, timelineFraction } from "./day-arc";

describe("timelineFraction", () => {
  it("pins the day ends and is monotonic through the meals", () => {
    expect(timelineFraction(5 * 60)).toBe(0);
    expect(timelineFraction(22 * 60)).toBe(1);
    const samples = [7, 9, 11, 13, 15, 17, 19, 20].map((h) => timelineFraction(h * 60));
    for (let i = 1; i < samples.length; i++) expect(samples[i]).toBeGreaterThan(samples[i - 1]);
  });

  it("puts mid-afternoon between the lunch and snack steps", () => {
    const f = timelineFraction(15 * 60);
    expect(f).toBeGreaterThan(0.375);
    expect(f).toBeLessThan(0.625);
  });
});

describe("DayTimeline", () => {
  it("names every step with its state and brings a meal into focus on tap", () => {
    const onSelect = vi.fn();
    render(
      <DayTimeline
        selected="lunch"
        onSelect={onSelect}
        nodes={[
          { slot: "breakfast", recipeId: "a", state: "logged", logged: "loved" },
          { slot: "lunch", recipeId: "b", state: "next", logged: null },
          { slot: "snack", recipeId: "c", state: "upcoming", logged: null },
          { slot: "dinner", recipeId: null, state: "missed", logged: null },
        ]}
      />,
    );
    expect(screen.getByRole("button", { name: "Breakfast, logged, loved it" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Lunch, up next" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Snack, later" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Dinner, not logged" }));
    expect(onSelect).toHaveBeenCalledWith("dinner");
  });
});
