"use client";

/**
 * usePlanner — the client's single door to /api/plan. Handles generation,
 * single-slot swaps, quota (429) and network failures. The server runs the
 * deterministic, guardrailed agent; the client only applies results.
 */

import { useCallback, useState } from "react";
import { useApp } from "@/lib/app-state";
import { localIsoDate } from "@/lib/domain/tracking";
import type { DayPlan, MealSlot, PlanPick } from "@/lib/domain/types";

interface PlanApiResponse {
  plan?: DayPlan;
  error?: string;
  message?: string;
  resetAt?: string;
  remainingToday?: number | null;
}

export interface Planner {
  /** Generate a plan; pass `date` to set tomorrow's table the evening before. */
  generate: (opts?: { date?: string }) => Promise<DayPlan | null>;
  swap: (slot: MealSlot, excludeCurrent?: boolean, date?: string) => Promise<PlanPick | null>;
  regenerate: () => Promise<DayPlan | null>;
  loading: boolean;
  swappingSlot: MealSlot | null;
  error: string | null;
  quotaHit: boolean;
  quotaResetAt: string | null;
  clearErrors: () => void;
}

export function usePlanner(): Planner {
  const app = useApp();
  const { state, hydrated, isPro } = app;
  const [loading, setLoading] = useState(false);
  const [swappingSlot, setSwappingSlot] = useState<MealSlot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [quotaHit, setQuotaHit] = useState(false);
  const [quotaResetAt, setQuotaResetAt] = useState<string | null>(null);

  const call = useCallback(
    async (slotFocus?: MealSlot, excludeRecipeIds?: string[], date = localIsoDate()): Promise<PlanApiResponse | null> => {
      const profile = state.profile;
      if (!profile) return null;
      try {
        const res = await fetch("/api/plan", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-device-id": state.deviceId },
          body: JSON.stringify({
            profile,
            date,
            history: state.history,
            exposures: state.exposures,
            pantryFoodIds: state.pantryFoodIds.length > 0 ? state.pantryFoodIds : undefined,
            slotFocus: slotFocus ?? null,
            excludeRecipeIds,
            pro: isPro,
          }),
        });
        if (res.status === 429 || res.status === 402) {
          const data = (await res.json().catch(() => null)) as PlanApiResponse | null;
          setQuotaHit(true);
          setQuotaResetAt(data?.resetAt ?? null);
          return data;
        }
        if (!res.ok) throw new Error("plan_failed");
        return (await res.json()) as PlanApiResponse;
      } catch {
        setError("We couldn't reach the planner. Check your connection — your saved plan is safe.");
        return null;
      }
    },
    [state.profile, state.history, state.exposures, state.pantryFoodIds, state.deviceId, isPro],
  );

  const generate = useCallback(
    async (opts?: { date?: string }) => {
      const date = opts?.date ?? localIsoDate();
      setLoading(true);
      setError(null);
      setQuotaHit(false);
      try {
        const data = await call(undefined, undefined, date);
        if (data?.plan) {
          if (data.plan.date === localIsoDate()) {
            app.setPlan(data.plan);
            app.incrementUsage(data.plan.date);
          } else {
            // Tomorrow's table: stored until the day arrives.
            app.setTomorrowPlan(data.plan);
            app.incrementUsage(data.plan.date);
          }
          return data.plan;
        }
        return null;
      } finally {
        setLoading(false);
      }
    },
    [app, call],
  );

  const swap = useCallback(
    async (slot: MealSlot, excludeCurrent = true, date?: string) => {
      const target = date ? state.tomorrowPlan : state.plan;
      const old = target?.meals[slot];
      setSwappingSlot(slot);
      setError(null);
      try {
        const data = await call(slot, excludeCurrent && old ? [old.recipeId] : undefined, date);
        if (!data) return null;
        const pick = data.plan?.meals[slot] ?? null;
        if (pick) {
          if (date) app.swapTomorrowMeal(slot, pick);
          else app.swapMealInPlan(slot, pick);
          return pick;
        }
        // Honest empty swap — keep the original pick; caller surfaces a note.
        return null;
      } finally {
        setSwappingSlot(null);
      }
    },
    [app, call, state.plan, state.tomorrowPlan],
  );

  const regenerate = generate;

  return {
    generate,
    swap,
    regenerate,
    loading: loading || !hydrated,
    swappingSlot,
    error,
    quotaHit,
    quotaResetAt,
    clearErrors: () => {
      setError(null);
      setQuotaHit(false);
      setQuotaResetAt(null);
    },
  };
}
