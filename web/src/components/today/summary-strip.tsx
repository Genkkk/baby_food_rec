/**
 * SummaryStrip: the day at a glance as one quiet line under the greeting
 * (spec v5 §5): meals planned, the iron-rich count, the first taste, and for
 * free users who used today's plan, the honest quota note. Inline content
 * only, so it can sit inside the PageHeader subtitle.
 */

"use client";

import { RECIPES } from "@/data/recipes";
import { useApp } from "@/lib/app-state";
import { SLOT_ORDER, type DayPlan } from "@/lib/domain/types";
import { isIronRichRecipe, shortAllergen } from "./meal-facts";

export function daySummaryParts(plan: DayPlan | null): string[] {
  if (!plan) return [];
  const picks = SLOT_ORDER.map((slot) => plan.meals[slot] ?? null).filter((p): p is NonNullable<typeof p> => p !== null);
  const ironCount = picks.filter((p) => {
    const recipe = RECIPES.find((r) => r.id === p.recipeId);
    return recipe != null && isIronRichRecipe(recipe);
  }).length;
  const firstTaste = picks.find((p) => p.introducesAllergen)?.introducesAllergen ?? null;
  const parts = [picks.length + (picks.length === 1 ? " meal planned" : " meals planned")];
  if (ironCount > 0) parts.push(ironCount + " iron-rich");
  if (firstTaste) parts.push("first " + shortAllergen(firstTaste) + " taste");
  return parts;
}

export function SummaryStrip({ plan }: { plan: DayPlan | null }) {
  const { usageLeftToday, isPro } = useApp();
  const parts = daySummaryParts(plan);
  const quotaNote = !isPro && usageLeftToday <= 0 ? "Free plan used today, resets at midnight" : null;
  if (parts.length === 0 && !quotaNote) return null;
  return (
    <>
      <span className="tabular">{parts.join(" · ")}</span>
      {quotaNote ? (
        <span className="t-footnote block text-fg-subtle">{quotaNote}</span>
      ) : null}
    </>
  );
}
