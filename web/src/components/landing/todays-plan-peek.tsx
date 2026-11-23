"use client"; import { RECIPES } from "@/data/recipes";
import { MEAL_SLOT_LABELS, type MealSlot, type PlanPick } from "@/lib/domain/types";
import { Clock, Flame, ShieldCheck } from "lucide-react";

/**
 * A real TinyTable plan rendered from actual library recipes. Honest preview:
 * the same cards, the same data, nothing simulated.
 */ const SAMPLE: Record<MealSlot, PlanPick> = { breakfast: { recipeId: "peanut-oatmeal", reason: "First peanut taste. One teaspoon, thinned into oatmeal.", safetyNotes: [], introducesAllergen: "peanut" }, lunch: { recipeId: "broccoli-beef-puree", reason: "Beef and broccoli. 1.8 mg iron.", safetyNotes: [], introducesAllergen: null }, snack: { recipeId: "avocado-banana-smash", reason: "No cooking. Three minutes.", safetyNotes: [], introducesAllergen: null }, dinner: { recipeId: "lentil-veggie-dahl", reason: "Lentils with squash for iron absorption.", safetyNotes: [], introducesAllergen: null },
}; export function TodaysPlanPeek() { return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-5 py-3">
        <p className="text-sm font-semibold text-ink">Today, for an 8 month old</p>
        <span className="text-xs text-ink-faint">Stage 2</span> </div>
      <ul className="divide-y divide-line">
        {(Object.keys(SAMPLE) as MealSlot[]).map((slot) => { const pick = SAMPLE[slot]; const r = RECIPES.find((x) => x.id === pick.recipeId); if (!r) return null; const iron = r.nutritionPerServing.ironMg ?? 0; const isIntro = pick.introducesAllergen != null; return (
            <li key={slot} className={"flex gap-4 px-5 py-3.5 " + (isIntro ? "bg-amber-soft/60" : "")}>
              <div className="w-20 shrink-0 pt-0.5 text-xs font-medium text-ink-faint">{MEAL_SLOT_LABELS[slot]}</div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-snug text-ink">{r.name}</p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-ink-soft">{pick.reason}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft">
                  <span className="inline-flex items-center gap-1 nums">
                    <Clock className="h-3 w-3" aria-hidden />
                    {r.prepMin + r.cookMin} min </span>
                  {iron >= 1.5 && (
                    <span className="inline-flex items-center gap-1 nums text-amber-deep">
                      <Flame className="h-3 w-3" aria-hidden />
                      {iron.toFixed(1)} mg iron </span>
                  )}
                  {isIntro && (
                    <span className="rounded-full bg-amber px-2 py-0.5 text-[11px] font-semibold text-white">first taste</span>
                  )}
                  <span className="inline-flex items-center gap-1 text-sage-deep">
                    <ShieldCheck className="h-3 w-3" aria-hidden /> screened </span> </div> </div> </li>
          );
        })} </ul> </div>
  );
}
