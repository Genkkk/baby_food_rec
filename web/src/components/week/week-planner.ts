"use client";

/**
 * useWeekPlanner — plans future days through /api/plan WITHOUT touching
 * today's or tomorrow's table. (usePlanner writes any non-today plan into
 * tomorrowPlan, which is right for "tomorrow, sorted" and wrong for Tue–Sun.)
 * Results live only in the week cache (see week-store). The request body and
 * the on-device fallback are identical to use-planner, so safety filtering,
 * quota and offline behaviour match the rest of the app.
 */

import { useCallback, useState } from "react";
import { useApp } from "@/lib/app-state";
import { generatePlan } from "@/lib/domain/agent";
import type { DayPlan, MealSlot, PlanHistoryEntry, PlanPick } from "@/lib/domain/types";

interface PlanApiResponse {
  plan?: DayPlan;
  guardrailNotes?: string[];
  error?: string;
  message?: string;
}

export interface WeekPlanner {
  /** Plan one future date; null on quota or failure. */
  generate: (date: string, extraHistory?: PlanHistoryEntry[]) => Promise<DayPlan | null>;
  /** One safe alternative for a slot on a date (the caller applies it to its cache). */
  swap: (date: string, slot: MealSlot, excludeRecipeId?: string | null) => Promise<PlanPick | null>;
  busy: boolean;
  offline: boolean;
  quotaHit: boolean;
  error: string | null;
  clearErrors: () => void;
}

export function useWeekPlanner(): WeekPlanner {
  const app = useApp();
  const { state, isPro } = app;
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const [quotaHit, setQuotaHit] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const call = useCallback(
    async (opts: { date: string; slotFocus?: MealSlot; excludeRecipeIds?: string[]; extraHistory?: PlanHistoryEntry[] }): Promise<PlanApiResponse | null> => {
      const profile = state.profile;
      if (!profile) return null;
      const input = {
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
      };
      try {
        const res = await fetch("/api/plan", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-device-id": state.deviceId },
          body: JSON.stringify({ ...input, pro: isPro }),
        });
        if (res.status === 429 || res.status === 402 || res.status === 403) {
          setQuotaHit(true);
          return null;
        }
        if (!res.ok) throw new Error("plan_failed");
        return (await res.json()) as PlanApiResponse;
      } catch {
        // Offline (TT-08): the planner is pure TypeScript — run it here.
        const local = generatePlan(input as Parameters<typeof generatePlan>[0]);
        setOffline(true);
        return { plan: local.plan, guardrailNotes: local.guardrailNotes };
      }
    },
    [state.profile, state.history, state.exposures, state.pantryFoodIds, state.deviceId, state.mode, isPro],
  );

  const generate = useCallback(
    async (date: string, extraHistory?: PlanHistoryEntry[]) => {
      setBusy(true);
      setError(null);
      setOffline(false);
      try {
        const data = await call({ date, extraHistory });
        if (!data) return null;
        if (!data.plan) {
          setError(data.message ?? data.error ?? "Pip couldn't plan that day — try again in a moment.");
          return null;
        }
        return data.plan;
      } finally {
        setBusy(false);
      }
    },
    [call],
  );

  const swap = useCallback(
    async (date: string, slot: MealSlot, excludeRecipeId?: string | null) => {
      setBusy(true);
      setError(null);
      try {
        const data = await call({ date, slotFocus: slot, excludeRecipeIds: excludeRecipeId ? [excludeRecipeId] : undefined });
        if (!data) return null;
        return data.plan?.meals[slot] ?? null;
      } finally {
        setBusy(false);
      }
    },
    [call],
  );

  return {
    generate,
    swap,
    busy,
    offline,
    quotaHit,
    error,
    clearErrors: () => {
      setError(null);
      setQuotaHit(false);
      setOffline(false);
    },
  };
}
