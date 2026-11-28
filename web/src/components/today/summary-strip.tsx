/**
 * SummaryStrip — the day at a glance, set as one centred line of facts under
 * the day arc (spec v4 §6): meals planned, iron-rich count, the first-taste
 * label and, for free users who used today’s plan, the honest quota note.
 */

"use client";

import { RECIPES } from "@/data/recipes";
import { Sticker } from "@/components/ui";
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
    <div className="mt-1">
      <h2 className="sr-only">Today at a glance</h2>
      <p className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 text-[13px] font-bold text-cocoa-soft">
        <span>
          <span className="nums text-cocoa">{picks.length}</span> meals planned
        </span>
        {ironCount > 0 ? (
          <>
            <span aria-hidden className="text-cocoa-faint">·</span>
            <span>
              <span className="nums text-peach-deep">{ironCount}</span> iron-rich
            </span>
          </>
        ) : null}
        {firstTaste ? <Sticker tone="lilac">First {shortAllergen(firstTaste)} taste</Sticker> : null}
      </p>
      {!isPro && usageLeftToday <= 0 ? (
        <p className="mt-1.5 text-center text-[12px] font-semibold text-cocoa-faint">Daily free plan used — resets at midnight</p>
      ) : null}
    </div>
  );
}
