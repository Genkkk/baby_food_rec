"use client";

/**
 * usePlanner: plans on the device. Generation and single-slot swaps call the
 * rules + random planner (domain/agent.ts) directly; nothing goes to a server
 * and there is no quota. The planner is guardrailed by the safety engine.
 */

import { useCallback, useState } from "react";
import { useApp } from "@/lib/app-state";
import { localIsoDate } from "@/lib/domain/tracking";
import { ageInMonths } from "@/lib/domain/stages";
import { generatePlan, type AgentInput, type AgentOutput } from "@/lib/domain/agent";
import type { DayPlan, MealSlot, PlanPick } from "@/lib/domain/types";

/** No meal plans before 4 months (WHO/AAP): readiness guidance instead. */
export const MIN_PLANNING_AGE_MONTHS = 4;
export const TOO_YOUNG_MESSAGE =
  "Solids start around 6 months (WHO/AAP). No meal plans before 4 months, so here is readiness guidance instead.";

export interface Planner {
  /** Generate a plan; pass `date` to set tomorrow's table the evening before. */
  generate: (opts?: { date?: string }) => Promise<DayPlan | null>;
  /** Swap one slot for a random other safe recipe. Null when nothing else fits. */
  swap: (slot: MealSlot, excludeCurrent?: boolean, date?: string) => Promise<PlanPick | null>;
  regenerate: () => Promise<DayPlan | null>;
  loading: boolean;
  swappingSlot: MealSlot | null;
  error: string | null;
  clearErrors: () => void;
}

export function usePlanner(): Planner {
  const app = useApp();
  const { state, hydrated } = app;
  const [loading, setLoading] = useState(false);
  const [swappingSlot, setSwappingSlot] = useState<MealSlot | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    (date: string, slotFocus?: MealSlot, excludeRecipeIds?: string[]): AgentOutput | null => {
      const profile = state.profile;
      if (!profile) return null;
      if (ageInMonths(profile.birthDate) < MIN_PLANNING_AGE_MONTHS) {
        setError(TOO_YOUNG_MESSAGE);
        return null;
      }
      const input: AgentInput = {
        profile,
        date,
        history: state.history.slice(0, 200),
        exposures: state.exposures,
        pantryFoodIds: state.pantryFoodIds.length > 0 ? state.pantryFoodIds : undefined,
        slotFocus: slotFocus ?? null,
        excludeRecipeIds,
        timeBudgetMin: profile.timeBudget,
        textureStep: profile.textureStep,
        mode: state.mode?.kind,
        daycare: state.daycare ? { days: state.daycare.days, nutFree: state.daycare.nutFree } : null,
      };
      try {
        return generatePlan(input);
      } catch {
        setError("Couldn't plan that right now. Try again.");
        return null;
      }
    },
    [state.profile, state.history, state.exposures, state.pantryFoodIds, state.mode, state.daycare],
  );

  const generate = useCallback(
    async (opts?: { date?: string }) => {
      const date = opts?.date ?? localIsoDate();
      setLoading(true);
      setError(null);
      try {
        const out = run(date);
        if (!out) return null;
        if (out.plan.date === localIsoDate()) app.setPlan(out.plan);
        else app.setTomorrowPlan(out.plan); // stored until the day arrives
        return out.plan;
      } finally {
        setLoading(false);
      }
    },
    [app, run],
  );

  const swap = useCallback(
    async (slot: MealSlot, excludeCurrent = true, date?: string) => {
      const target = date ? state.tomorrowPlan : state.plan;
      const old = target?.meals[slot];
      setSwappingSlot(slot);
      setError(null);
      try {
        const out = run(date ?? target?.date ?? localIsoDate(), slot, excludeCurrent && old ? [old.recipeId] : undefined);
        const pick = out?.plan.meals[slot] ?? null;
        if (!pick) return null; // honest empty swap: keep the original pick
        if (date) app.swapTomorrowMeal(slot, pick);
        else app.swapMealInPlan(slot, pick);
        return pick;
      } finally {
        setSwappingSlot(null);
      }
    },
    [app, run, state.plan, state.tomorrowPlan],
  );

  return {
    generate,
    swap,
    regenerate: generate,
    loading: loading || !hydrated,
    swappingSlot,
    error,
    clearErrors: () => setError(null),
  };
}
