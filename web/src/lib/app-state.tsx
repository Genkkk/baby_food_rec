"use client";

/**
 * TinyTable client state — a single versioned localStorage document
 * ("tinytable.state.v1"). v1 keeps everything on-device (privacy-first for
 * baby data; server accounts are a v2 roadmap item), so the server only ever
 * sees what a plan request needs: profile + history + exposures + pantry.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { FREE_ENTITLEMENT, isProActive, type Entitlement } from "@/lib/domain/billing";
import { isoDate } from "@/lib/domain/stages";
import {
  FREE_DAILY_PLANS,
} from "@/lib/domain/billing";
import type {
  AllergenExposure,
  AllergenGroup,
  BabyProfile,
  DayPlan,
  MealSlot,
  PlanHistoryEntry,
} from "@/lib/domain/types";

const STORAGE_KEY = "tinytable.state.v1";

export interface TinyTableState {
  version: 1;
  deviceId: string;
  profile: BabyProfile | null;
  onboardedAt: string | null;
  consentAcceptedAt: string | null;
  plan: DayPlan | null;
  history: PlanHistoryEntry[];
  exposures: AllergenExposure[];
  savedRecipeIds: string[];
  pantryFoodIds: string[];
  entitlement: Entitlement;
  /** Free-tier usage: { date, count }. */
  usage: { date: string; count: number } | null;
  /** ISO date the 7-day trial started (US-37). */
  trialStartedAt: string | null;
  /** Per-slot rejection for the current plan (US-11): { date, slots }. */
  rejected: { date: string; slots: MealSlot[] } | null;
}

function makeId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function initialState(): TinyTableState {
  return {
    version: 1,
    deviceId: makeId(),
    profile: null,
    onboardedAt: null,
    consentAcceptedAt: null,
    plan: null,
    history: [],
    exposures: [],
    savedRecipeIds: [],
    pantryFoodIds: [],
    entitlement: FREE_ENTITLEMENT,
    usage: null,
    trialStartedAt: null,
    rejected: null,
  };
}

function loadState(): TinyTableState {
  if (typeof window === "undefined") return initialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialState();
    const parsed = JSON.parse(raw) as Partial<TinyTableState>;
    const base = initialState();
    return {
      ...base,
      ...parsed,
      entitlement: { ...FREE_ENTITLEMENT, ...parsed.entitlement },
      version: 1,
    };
  } catch {
    return initialState();
  }
}

interface AppStateCtx {
  state: TinyTableState;
  hydrated: boolean;
  setProfile: (p: BabyProfile) => void;
  acceptConsent: () => void;
  setPlan: (plan: DayPlan) => void;
  clearPlan: () => void;
  logHistory: (entries: PlanHistoryEntry[]) => void;
  swapMealInPlan: (slot: MealSlot, pick: DayPlan["meals"][MealSlot]) => void;
  markServed: (slot: string) => void;
  rejectMeal: (slot: string) => void;
  introduceAllergen: (group: AllergenGroup, date?: string) => void;
  resolveAllergen: (group: AllergenGroup, status: "cleared" | "reacted" | "observing", note?: string) => void;
  toggleSavedRecipe: (id: string) => void;
  togglePantryFood: (id: string) => void;
  setPantry: (ids: string[]) => void;
  grantEntitlement: (e: Entitlement, trial?: boolean) => void;
  downgrade: () => void;
  /** Days left in the 7-day trial (null if not trialing). */
  trialDaysLeft: number | null;
  /** Slots rejected on today's plan. */
  rejectedToday: MealSlot[];
  isRejected: (slot: MealSlot) => boolean;
  undoReject: (slot: MealSlot) => void;
  incrementUsage: () => void;
  usageLeftToday: number;
  isPro: boolean;
  reset: () => void;
}

const Ctx = createContext<AppStateCtx | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<TinyTableState>(() => initialState());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setState(loadState());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // storage full/blocked — app still works in-memory
    }
  }, [state, hydrated]);

  const today = isoDate();

  const patch = useCallback((fn: (s: TinyTableState) => TinyTableState) => {
    setState((s) => fn(s));
  }, []);

  const api = useMemo<AppStateCtx>(() => {
    const usageCount = state.usage?.date === today ? state.usage.count : 0;
    const pro = isProActive(state.entitlement, today);
    return {
      state,
      hydrated,
      setProfile: (p) =>
        patch((s) => ({ ...s, profile: p, onboardedAt: s.onboardedAt ?? today })),
      acceptConsent: () => patch((s) => ({ ...s, consentAcceptedAt: today })),
      setPlan: (plan) =>
        patch((s) => {
          const entries: PlanHistoryEntry[] = (Object.keys(plan.meals) as MealSlot[])
            .filter((slot) => plan.meals[slot] != null)
            .map((slot) => ({
              date: plan.date,
              mealSlot: slot,
              recipeId: plan.meals[slot]!.recipeId,
              action: "served" as const,
            }));
          return {
            ...s,
            plan,
            history: [...entries, ...s.history].slice(0, 200),
          };
        }),
      clearPlan: () => patch((s) => ({ ...s, plan: null })),
      logHistory: (entries) => patch((s) => ({ ...s, history: [...entries, ...s.history].slice(0, 200) })),
      swapMealInPlan: (slot, pick) =>
        patch((s) => {
          if (!s.plan) return s;
          const meals = { ...s.plan.meals, [slot]: pick };
          const removed = s.plan.meals[slot];
          const entry: PlanHistoryEntry | null = removed
            ? {
                date: s.plan.date,
                mealSlot: slot,
                recipeId: removed.recipeId,
                action: "rejected" as const,
              }
            : null;
          return {
            ...s,
            plan: { ...s.plan, meals },
            history: entry ? [entry, ...s.history] : s.history,
          };
        }),
      markServed: (slot) =>
        patch((s) => {
          const pick = s.plan?.meals[slot as MealSlot];
          if (!pick || !s.plan) return s;
          const entry: PlanHistoryEntry = {
            date: s.plan.date,
            mealSlot: slot as MealSlot,
            recipeId: pick.recipeId,
            action: "served",
          };
          return { ...s, plan: s.plan, history: [entry, ...s.history].slice(0, 200) };
        }),
      rejectMeal: (slot) =>
        patch((s) => {
          const pick = s.plan?.meals[slot as MealSlot];
          if (!pick || !s.plan) return s;
          const entry: PlanHistoryEntry = {
            date: s.plan.date,
            mealSlot: slot as MealSlot,
            recipeId: pick.recipeId,
            action: "rejected",
          };
          const rejected =
            s.rejected?.date === s.plan.date
              ? { date: s.plan.date, slots: [...new Set([...s.rejected.slots, slot as MealSlot])] }
              : { date: s.plan.date, slots: [slot as MealSlot] };
          return { ...s, plan: s.plan, history: [entry, ...s.history].slice(0, 200), rejected };
        }),
      introduceAllergen: (group, date = today) =>
        patch((s) => {
          const existing = s.exposures.find((e) => e.group === group);
          if (existing && existing.status === "observing") return s;
          const next = existing
            ? s.exposures.map((e) => (e.group === group ? { group, firstTriedDate: date, status: "observing" as const } : e))
            : [...s.exposures, { group, firstTriedDate: date, status: "observing" as const }];
          return { ...s, exposures: next };
        }),
      resolveAllergen: (group, status, note) =>
        patch((s) => ({
          ...s,
          exposures: s.exposures.map((e) =>
            e.group === group
              ? { ...e, status, resolvedAt: today, ...(note !== undefined ? { note } : {}) }
              : e,
          ),
        })),
      toggleSavedRecipe: (id) =>
        patch((s) => ({
          ...s,
          savedRecipeIds: s.savedRecipeIds.includes(id)
            ? s.savedRecipeIds.filter((x) => x !== id)
            : [...s.savedRecipeIds, id],
        })),
      togglePantryFood: (id) =>
        patch((s) => ({
          ...s,
          pantryFoodIds: s.pantryFoodIds.includes(id)
            ? s.pantryFoodIds.filter((x) => x !== id)
            : [...s.pantryFoodIds, id],
        })),
      setPantry: (ids) => patch((s) => ({ ...s, pantryFoodIds: ids })),
      grantEntitlement: (e, trial = false) =>
        patch((s) => ({ ...s, entitlement: e, trialStartedAt: trial ? today : s.trialStartedAt })),
      downgrade: () => patch((s) => ({ ...s, entitlement: FREE_ENTITLEMENT, trialStartedAt: null })),
      incrementUsage: () =>
        patch((s) => ({
          ...s,
          usage: { date: today, count: (s.usage?.date === today ? s.usage.count : 0) + 1 },
        })),
      usageLeftToday: pro ? Infinity : Math.max(0, FREE_DAILY_PLANS - usageCount),
      trialDaysLeft: (() => {
        if (!pro || !state.trialStartedAt) return null;
        const elapsed = Math.floor((Date.parse(today) - Date.parse(state.trialStartedAt)) / 86400000);
        return Math.max(0, 7 - elapsed);
      })(),
      rejectedToday: state.rejected?.date === today ? state.rejected.slots : [],
      isRejected: (slot: MealSlot) => state.rejected?.date === today && state.rejected.slots.includes(slot),
      undoReject: (slot: MealSlot) =>
        patch((s) => {
          if (!s.rejected) return s;
          const slots = s.rejected.slots.filter((x) => x !== slot);
          // Also drop the most recent rejection history entry for this slot today.
          const idx = s.history.findIndex((h) => h.date === today && h.mealSlot === slot && h.action === "rejected");
          const history = idx >= 0 ? [...s.history.slice(0, idx), ...s.history.slice(idx + 1)] : s.history;
          return { ...s, rejected: slots.length > 0 ? { ...s.rejected, slots } : null, history };
        }),
      isPro: pro,
      reset: () => setState(initialState()),
    };
  }, [state, hydrated, patch, today]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useApp(): AppStateCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useApp must be used inside AppStateProvider");
  return ctx;
}
