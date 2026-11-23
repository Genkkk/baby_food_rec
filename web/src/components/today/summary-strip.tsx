/**
 * SummaryStrip — the day-at-a-glance chip row under the header (brief §4.1):
 * meals planned, iron-rich count, the first-taste sticker and, for free
 * users who used today’s plan, the honest quota chip.
 */

"use client";

import { RECIPES } from "@/data/recipes";
import { Sticker, Chip } from "@/components/ui";
import { useApp } from "@/lib/app-state";
import { SLOT_ORDER, type DayPlan } from "@/lib/domain/types";
import { isIronRichRecipe, shortAllergen } from "./meal-facts";

export function SummaryStrip({ plan }: { plan: DayPlan | null }) {
  const { usageLeftToday, isPro } = useApp();

  const picks = plan
    ? SLOT_ORDER.map((slot) => plan.meals[slot] ?? null).filter((p): p is NonNullable<typeof p> => p !== null)
    : [];
  const ironCount = picks.filter((p) => {
    const recipe = RECIPES.find((r) => r.id === p.recipeId);
    return recipe != null && isIronRichRecipe(recipe);
  }).length;
  const firstTaste = picks.find((p) => p.introducesAllergen)?.introducesAllergen ?? null;

  return (
    <div className="mt-3">
      <h2 className="sr-only">Today at a glance</h2>
      <div className="flex flex-wrap items-center gap-2">
      <Chip tone="paper">
        <span className="nums">{picks.length}</span> meals planned
      </Chip>
      {ironCount > 0 ? (
        <Chip tone="peach">
          <span className="nums">{ironCount}</span> iron-rich
        </Chip>
      ) : null}
      {firstTaste ? <Sticker tone="lilac">First {shortAllergen(firstTaste)} taste</Sticker> : null}
      {!isPro && usageLeftToday <= 0 ? (
          <Chip tone="paper">Daily free plan used — resets at midnight</Chip>
        ) : null}
      </div>
    </div>
  );
}
