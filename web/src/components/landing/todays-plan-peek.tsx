"use client";

import { useApp } from "@/lib/app-state";
import { RECIPES } from "@/data/recipes";
import { ALL_MEAL_SLOTS } from "@/lib/domain/agent";
import { MEAL_SLOT_LABELS, type PlanPick } from "@/lib/domain/types";
import { Check, Clock, Flame, Heart } from "lucide-react";

/**
 * A gentle, static "peek" at a real TinyTable plan — actual recipes from the
 * library rendered as soft tactile cards. Warm and honest: no fake terminal,
 * no simulated typing — just what a parent will actually see.
 */

const SAMPLE: Partial<Record<typeof ALL_MEAL_SLOTS[number], PlanPick>> = {
  breakfast: {
    recipeId: "peanut-oatmeal",
    reason: "First peanut taste — 1 tsp thinned into oatmeal, watched closely, then kept in rotation.",
    safetyNotes: [],
    introducesAllergen: "peanut",
  },
  lunch: {
    recipeId: "broccoli-beef-puree",
    reason: "Iron-rich (1.8 mg) from beef — the nutrient that matters most right now.",
    safetyNotes: [],
    introducesAllergen: null,
  },
  snack: {
    recipeId: "avocado-banana-smash",
    reason: "Ready in 3 minutes, no cooking.",
    safetyNotes: [],
    introducesAllergen: null,
  },
  dinner: {
    recipeId: "lentil-veggie-dahl",
    reason: "Plant iron paired with squash for better absorption.",
    safetyNotes: [],
    introducesAllergen: null,
  },
};

const EMOJI: Record<string, string> = {
  breakfast: "🌅",
  lunch: "☀️",
  snack: "🫧",
  dinner: "🌙",
};

export function TodaysPlanPeek() {
  const { state, hydrated } = useApp();
  const hasProfile = hydrated && state.profile != null;

  return (
    <div className="relative overflow-visible sm:overflow-visible">
      {/* soft blob behind */}
      <div
        aria-hidden
        className="absolute -inset-4 sm:-inset-6 rounded-[3rem] bg-gradient-to-br from-honey-soft via-peach-soft to-sage-soft opacity-70 blur-2xl"
      />

      <div className="card-lift relative rotate-1 rounded-[2rem] border-[1.5px] border-line bg-card p-5 shadow-lift sm:rotate-2">
        <div className="flex items-center justify-between">
          <p className="font-display text-lg font-bold text-ink">
            {hasProfile ? state.profile!.name + "'s day" : "A day with TinyTable"}
          </p>
          <span className="label rounded-full bg-sage-soft px-3 py-1 text-sage-deep">8 months</span>
        </div>

        <div className="mt-4 space-y-3">
          {ALL_MEAL_SLOTS.map((slot) => {
            const pick = SAMPLE[slot];
            const recipe = pick ? RECIPES.find((r) => r.id === pick.recipeId) : null;
            if (!pick || !recipe) return null;
            const isIntro = pick.introducesAllergen != null;
            const iron = recipe.nutritionPerServing.ironMg ?? 0;
            return (
              <div
                key={slot}
                className={
                  "rounded-3xl border-[1.5px] p-4 " +
                  (isIntro
                    ? "border-peach/60 bg-peach-soft/60"
                    : "border-line bg-card-soft")
                }
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="label text-ink-soft">
                    {EMOJI[slot]} {MEAL_SLOT_LABELS[slot]}
                  </p>
                  {isIntro && (
                    <span className="label rounded-full bg-peach-deep px-2.5 py-1 text-white">
                      new taste
                    </span>
                  )}
                </div>
                <p className="mt-1.5 font-display text-lg font-bold leading-snug text-ink">
                  {recipe.name}
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{pick.reason}</p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-bg-warm px-2.5 py-1 text-xs font-bold text-ink-soft">
                    <Clock className="h-3 w-3" aria-hidden />
                    {recipe.prepMin + recipe.cookMin} min
                  </span>
                  {iron >= 1.5 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-peach-soft px-2.5 py-1 text-xs font-bold text-peach-deep">
                      <Flame className="h-3 w-3" aria-hidden />
                      iron {iron.toFixed(1)} mg
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-full bg-bg-warm px-2.5 py-1 text-xs font-bold text-ink-soft">
                    <Check className="h-3 w-3 text-sage-deep" aria-hidden />
                    screened
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <p className="mt-4 flex items-center gap-2 text-center text-xs font-semibold text-ink-faint">
          <Heart className="h-3.5 w-3.5 fill-current text-peach" aria-hidden />
          Every recipe checked twice — before planning, and again before serving.
        </p>
      </div>

      {/* little floating accents */}
      <div
        aria-hidden
        className="absolute -left-3 -top-4 hidden -rotate-6 rounded-xl border border-line bg-card px-3 py-1.5 text-xs font-bold text-ink-soft shadow-soft sm:block animate-float"
      >
        🥜 peanut · day 1
      </div>
      <div
        aria-hidden
        className="absolute -right-2 bottom-16 hidden rotate-6 rounded-xl border border-line bg-card px-3 py-1.5 text-xs font-bold text-ink-soft shadow-soft sm:block animate-sway"
      >
        🥕 iron ×2 today
      </div>
    </div>
  );
}
