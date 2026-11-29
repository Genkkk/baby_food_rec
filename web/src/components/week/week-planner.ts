"use client";

/**
 * useWeekPlanner: plans future days on the device WITHOUT touching today's
 * or tomorrow's table. (usePlanner writes any non-today plan into
 * tomorrowPlan, which is right for "tomorrow, sorted" and wrong for Tue to
 * Sun.) Results live only in the week cache (see week-store). Inputs match
 * use-planner, so safety filtering is identical; every day can be planned.
 */

import { useCallback, useState } from "react";
import { useApp } from "@/lib/app-state";
import { generatePlan, type AgentInput } from "@/lib/domain/agent";
import type { DayPlan, MealSlot, PlanHistoryEntry, PlanPick } from "@/lib/domain/types";

export interface WeekPlanner {
  /** Plan one future date; null on failure. */
  generate: (date: string, extraHistory?: PlanHistoryEntry[]) => Promise<DayPlan | null>;
  /** One safe alternative for a slot on a date (the caller applies it to its cache). */
  swap: (date: string, slot: MealSlot, excludeRecipeId?: string | null) => Promise<PlanPick | null>;
  busy: boolean;
  error: string | null;
  clearErrors: () => void;
}

export function useWeekPlanner(): WeekPlanner {
  const { state } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    (opts: { date: string; slotFocus?: MealSlot; excludeRecipeIds?: string[]; extraHistory?: PlanHistoryEntry[] }): DayPlan | null => {
      const profile = state.profile;
      if (!profile) return null;
      const input: AgentInput = {
        profile,
        date: opts.date,
        // Days already planned this week count as "served" so the planner
        // varies the week instead of repeating Monday's breakfast 7 times.
        history: [...(opts.extraHistory ?? []), ...state.history].slice(0, 200),
        exposures: state.exposures,
        pantryFoodIds: state.pantryFoodIds.length > 0 ? state.pantryFoodIds : undefined,
        slotFocus: opts.slotFocus ?? null,
        excludeRecipeIds: opts.excludeRecipeIds,
        timeBudgetMin: profile.timeBudget,
        textureStep: profile.textureStep,
        mode: state.mode?.kind,
        daycare: state.daycare ? { days: state.daycare.days, nutFree: state.daycare.nutFree } : null,
      };
      try {
        return generatePlan(input).plan;
      } catch {
        return null;
      }
    },
    [state.profile, state.history, state.exposures, state.pantryFoodIds, state.mode, state.daycare],
  );

  const generate = useCallback(
    async (date: string, extraHistory?: PlanHistoryEntry[]) => {
      setBusy(true);
      setError(null);
      try {
        const plan = run({ date, extraHistory });
        if (!plan) {
          if (state.profile) setError("Couldn't plan that day. Try again.");
          return null;
        }
        return plan;
      } finally {
        setBusy(false);
      }
    },
    [run, state.profile],
  );

  const swap = useCallback(
    async (date: string, slot: MealSlot, excludeRecipeId?: string | null) => {
      setBusy(true);
      setError(null);
      try {
        const plan = run({ date, slotFocus: slot, excludeRecipeIds: excludeRecipeId ? [excludeRecipeId] : undefined });
        return plan?.meals[slot] ?? null;
      } finally {
        setBusy(false);
      }
    },
    [run],
  );

  return {
    generate,
    swap,
    busy,
    error,
    clearErrors: () => setError(null),
  };
}
