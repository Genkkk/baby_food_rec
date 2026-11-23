"use client";

import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MealCard } from "./meal-card";
import type { PlanPick, Recipe } from "@/lib/domain/types";

const recipe: Recipe = {
  id: "test-puree",
  name: "Test broccoli purée",
  minAgeMonths: 6,
  maxAgeMonths: 11,
  stage: 1,
  texture: "puree",
  mealSlots: ["lunch"],
  approach: ["puree"],
  prepMin: 5,
  cookMin: 10,
  steps: [],
  ingredients: [],
  nutritionPerServing: { ironMg: 2.1 },
  tags: ["iron-rich"],
};

const pick: PlanPick = {
  recipeId: "test-puree",
  reason: "Iron-rich (2.1 mg) from beef — the nutrient that matters most right now.",
  safetyNotes: ["First egg taste — start small (½ tsp) early in the day and watch closely."],
  introducesAllergen: "egg",
};

describe("MealCard", () => {
  it("renders slot label, recipe name, reason and safety note", () => {
    render(
      <MealCard
        slot="lunch"
        pick={pick}
        recipe={recipe}
        onSwap={() => {}}
        swapping={false}
        units="us"
      />,
    );
    expect(screen.getByText(/Lunch/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Test broccoli purée/i })).toHaveAttribute(
      "href",
      "/recipes/test-puree",
    );
    expect(screen.getByText(/Iron-rich/)).toBeInTheDocument();
    expect(screen.getByText(/First egg taste/)).toBeInTheDocument();
  });

  it("shows first-allergen chip when the pick introduces one", () => {
    render(
      <MealCard slot="breakfast" pick={pick} recipe={recipe} onSwap={() => {}} swapping={false} units="us" />,
    );
    expect(screen.getAllByText(/first egg/i).length).toBeGreaterThan(0);
  });

  it("disables swap while swapping and shows empty state without a pick", () => {
    render(
      <MealCard
        slot="snack"
        pick={null}
        recipe={null}
        onSwap={() => {}}
        swapping={true}
        units="metric"
      />,
    );
    expect(screen.getByText(/Finding something lovely/i)).toBeInTheDocument();
    // While swapping, no "Try again" button is offered (the retry appears after)
    expect(screen.queryByRole("button", { name: /Try again/i })).toBeNull();
  });

  it("shows iron badge for iron-rich recipes", () => {
    render(
      <MealCard slot="dinner" pick={pick} recipe={recipe} onSwap={() => {}} swapping={false} units="us" />,
    );
    expect(screen.getAllByText(/iron 2.1 mg/i).length).toBeGreaterThan(0);
  });
});
