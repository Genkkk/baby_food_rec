"use client";

/**
 * TinyTable client state — one versioned localStorage document
 * ("tinytable.state.v2"). Everything about the baby stays on the parent's
 * device (privacy-first); planning runs on the device.
 *
 * v2 adds: MealLog[] (the journal), learned likes/dislikes, and a small
 * undo stack for learned preferences.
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
import { learnedFromLogs, localIsoDate } from "@/lib/domain/tracking";
import { setTrackDeviceId } from "@/lib/track";
import { RECIPES } from "@/data/recipes";
import { foodIndex } from "@/data/foods";
import type {
  AllergenExposure,
  AllergenGroup,
  AppMode,
  BabyProfile,
  DayPlan,
  MealLog,
  MealSlot,
  PlanHistoryEntry,
} from "@/lib/domain/types";

const STORAGE_KEY = "tinytable.state.v2";
/** Siblings: { activeId, docs: { childId: state } }. The active child's state lives in STORAGE_KEY. */
const CHILDREN_KEY = "tinytable.children";

export interface TinyTableState {
  version: 2;
  deviceId: string;
  profile: BabyProfile | null;
  onboardedAt: string | null;
  consentAcceptedAt: string | null;
  plan: DayPlan | null;
  history: PlanHistoryEntry[];
  logs: MealLog[];
  exposures: AllergenExposure[];
  savedRecipeIds: string[];
  pantryFoodIds: string[];
  /** Per-slot rejection for the current plan: { date, slots }. */
  rejected: { date: string; slots: MealSlot[] } | null;
  /** Praise rewards: the date the day's praise was dismissed, and streak tiers (in days) earned. */
  praise: { dismissedOn: string | null; earned: number[]; lastStreak: number };
  /** Tomorrow's table, set the evening before; promoted to `plan` when the day arrives. */
  tomorrowPlan: DayPlan | null;
  /** Shopping-list checks for tomorrow's plan: { plan date, checked food ids }. */
  shopping: { date: string; checked: string[] } | null;
  /** Transient life mode that changes what gets planned (TT-21 sick, TT-24 travel). */
  mode: { kind: AppMode; since: string } | null;
  /** Daycare weeks (TT-10): weekday indexes 0=Sun…6=Sat, nut-free classroom, who handles lunch. */
  daycare: { days: number[]; nutFree: boolean; lunch: "packed" | "daycare" } | null;
  /** Pediatrician's introduction order override (TT-15); null = evidence priority. */
  allergenOrder: AllergenGroup[] | null;
  /** Lapse capture (TT-25). */
  lapse: { askedAt: string; reason?: string; pausedUntil?: string } | null;
  /** This child's stable id (siblings are kept per child, see CHILDREN_KEY). */
  childId: string;
  /** What was learned from logs (TT-03): each entry is undoable. */
  learned: { id: string; foodId: string; kind: "like" | "dislike"; date: string }[];
  /** Food ids the parent removed from learned preferences (never re-learned automatically). */
  unlearned: string[];
  /** ISO date of the previous app open (TT-25 exit survey). */
  lastSeenAt: string | null;
}

const LAST_SEEN_KEY = "tinytable.lastSeen";
/** Stable per-browser analytics id (siblings each carry their own deviceId field). */
const DEVICE_KEY = "tinytable.device";

function makeId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function initialState(): TinyTableState {
  return {
    version: 2,
    deviceId: makeId(),
    profile: null,
    onboardedAt: null,
    consentAcceptedAt: null,
    plan: null,
    history: [],
    logs: [],
    exposures: [],
    savedRecipeIds: [],
    pantryFoodIds: [],
    rejected: null,
    praise: { dismissedOn: null, earned: [], lastStreak: 0 },
    tomorrowPlan: null,
    shopping: null,
    mode: null,
    daycare: null,
    allergenOrder: null,
    lapse: null,
    childId: makeId(),
    learned: [],
    unlearned: [],
    lastSeenAt: null,
  };
}

/**
 * Keys from older documents (the retired paid tier: entitlement, usage,
 * trialStartedAt) are dropped on load so they never ride along.
 */
const RETIRED_KEYS = ["entitlement", "usage", "trialStartedAt"] as const;

function withoutRetiredKeys<T extends object>(doc: T): T {
  if (!doc || typeof doc !== "object") return doc;
  const out = { ...doc } as Record<string, unknown>;
  for (const k of RETIRED_KEYS) delete out[k];
  return out as T;
}

/**
 * Turn any saved document (v1, v2, or one from the retired paid tier) into a
 * valid current state. Unknown and retired keys are dropped.
 */
export function normalizeState(raw: unknown, today: string = localIsoDate()): TinyTableState {
  if (!raw || typeof raw !== "object") return initialState();
  const parsed = withoutRetiredKeys(raw as Partial<TinyTableState>);
  const base = initialState();
  const merged: TinyTableState = {
    ...base,
    ...parsed,
    logs: Array.isArray(parsed.logs) ? parsed.logs : [],
    praise: { dismissedOn: parsed.praise?.dismissedOn ?? null, earned: Array.isArray(parsed.praise?.earned) ? parsed.praise.earned : [], lastStreak: typeof parsed.praise?.lastStreak === "number" ? parsed.praise.lastStreak : 0 },
    tomorrowPlan: parsed.tomorrowPlan ?? null,
    shopping: parsed.shopping && Array.isArray(parsed.shopping.checked) ? parsed.shopping : null,
    mode: parsed.mode && (parsed.mode.kind === "sick" || parsed.mode.kind === "travel") ? parsed.mode : null,
    daycare: parsed.daycare && Array.isArray(parsed.daycare.days) ? parsed.daycare : null,
    allergenOrder: Array.isArray(parsed.allergenOrder) ? parsed.allergenOrder : null,
    lapse: parsed.lapse ?? null,
    childId: typeof parsed.childId === "string" ? parsed.childId : base.childId,
    learned: Array.isArray(parsed.learned) ? parsed.learned : [],
    unlearned: Array.isArray(parsed.unlearned) ? parsed.unlearned : [],
    version: 2,
  };
  return promoteIfDue(merged, today);
}

function loadState(): TinyTableState {
  if (typeof window === "undefined") return initialState();
  try {
    // Migrate a v1 document if present (adds the journal fields).
    const v1 = window.localStorage.getItem("tinytable.state.v1");
    const raw = window.localStorage.getItem(STORAGE_KEY) ?? (v1 ? v1 : null);
    if (!raw) return initialState();
    try {
      return normalizeState(JSON.parse(raw), localIsoDate());
    } catch {
      // Unreadable document: keep the raw text so it can be recovered, instead
      // of letting the fresh empty state overwrite it on the next save.
      try {
        window.localStorage.setItem("tinytable.state.corrupt." + Date.now(), raw);
      } catch {
        /* storage full: nothing more we can do */
      }
      return initialState();
    }
  } catch {
    return initialState();
  }
}

/** The day arrived while the app was closed: tomorrow's table is today's now. */
function promoteIfDue(s: TinyTableState, today: string): TinyTableState {
  const t = s.tomorrowPlan;
  if (!t || t.date !== today) return s;
  const entries: PlanHistoryEntry[] = (Object.keys(t.meals) as MealSlot[])
    .filter((slot) => t.meals[slot] != null)
    .map((slot) => ({ date: t.date, mealSlot: slot, recipeId: t.meals[slot]!.recipeId, action: "served" as const }));
  return {
    ...s,
    plan: t,
    tomorrowPlan: null,
    history: [...entries, ...s.history].slice(0, 400),
    shopping: s.shopping?.date === today ? null : s.shopping,
  };
}

export interface LogInput {
  date: string;
  mealSlot: MealLog["mealSlot"];
  recipeId: string | null;
  foodIds: string[];
  amount: MealLog["amount"];
  reaction: boolean;
  reactionNote?: string;
  note?: string;
}

interface AppStateCtx {
  state: TinyTableState;
  hydrated: boolean;
  setProfile: (p: BabyProfile) => void;
  updateProfile: (patch: Partial<BabyProfile>) => void;
  acceptConsent: () => void;
  setPlan: (plan: DayPlan) => void;
  clearPlan: () => void;
  swapMealInPlan: (slot: MealSlot, pick: DayPlan["meals"][MealSlot]) => void;
  logHistory: (entries: PlanHistoryEntry[]) => void;
  logMeal: (input: LogInput) => MealLog;
  updateLog: (id: string, patch: Partial<MealLog>) => void;
  removeLog: (id: string) => void;
  logFor: (date: string, slot: MealLog["mealSlot"]) => MealLog | null;
  markServed: (slot: MealSlot) => void;
  rejectMeal: (slot: MealSlot) => void;
  undoReject: (slot: MealSlot) => void;
  rejectedToday: MealSlot[];
  isRejected: (slot: MealSlot) => boolean;
  /** Tomorrow's table (set the evening before). */
  tomorrowPlan: DayPlan | null;
  setTomorrowPlan: (plan: DayPlan) => void;
  swapTomorrowMeal: (slot: MealSlot, pick: DayPlan["meals"][MealSlot]) => void;
  clearTomorrowPlan: () => void;
  /** Shopping-list checks for tomorrow's plan. */
  shoppingChecked: string[];
  toggleShoppingCheck: (foodId: string) => void;
  shoppingAddToPantry: (foodIds: string[]) => void;
  /** Hide today's praise card (it comes back tomorrow). */
  dismissPraise: () => void;
  /** Life modes (sick / travel) that change planning (TT-21, TT-24). */
  mode: AppMode | null;
  setMode: (kind: AppMode | null) => void;
  /** Daycare weeks (TT-10). */
  daycare: TinyTableState["daycare"];
  setDaycare: (d: TinyTableState["daycare"]) => void;
  /** Pediatrician's introduction order override (TT-15). */
  allergenOrder: AllergenGroup[] | null;
  setAllergenOrder: (order: AllergenGroup[] | null) => void;
  /** Lapse capture (TT-25). */
  lapse: TinyTableState["lapse"];
  setLapse: (l: TinyTableState["lapse"]) => void;
  /** What was learned from meal logs (TT-03). */
  learned: TinyTableState["learned"];
  undoLearned: (id: string) => void;
  /** Previous app open (TT-25). */
  lastSeenAt: string | null;
  /** Replace the whole state (backup restore, TT-13). */
  replaceState: (s: TinyTableState) => void;
  /** Siblings (TT-27): every child kept as its own full state; one is active. */
  children: { id: string; name: string; birthDate: string; onboarded: boolean }[];
  currentChildId: string;
  switchChild: (id: string) => void;
  startNewChild: () => void;
  removeChild: (id: string) => void;
  /** Record streak tiers (in days) that have been celebrated. */
  earnPraise: (tiers: number[]) => void;
  /** Remember the most recent completed-day streak (TT-11 welcome-back). */
  setLastStreak: (n: number) => void;
  introduceAllergen: (group: AllergenGroup, date?: string) => void;
  resolveAllergen: (group: AllergenGroup, status: "cleared" | "reacted" | "observing", note?: string) => void;
  toggleSavedRecipe: (id: string) => void;
  togglePantryFood: (id: string) => void;
  setPantry: (ids: string[]) => void;
  reset: () => void;
}

const Ctx = createContext<AppStateCtx | null>(null);

interface ChildrenDoc {
  activeId: string;
  docs: Record<string, TinyTableState>;
}

function loadChildren(): ChildrenDoc {
  try {
    const raw = window.localStorage.getItem(CHILDREN_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ChildrenDoc>;
      return { activeId: parsed.activeId ?? "", docs: parsed.docs ?? {} };
    }
  } catch {
    /* first run */
  }
  return { activeId: "", docs: {} };
}

function saveChildren(doc: ChildrenDoc): void {
  try {
    window.localStorage.setItem(CHILDREN_KEY, JSON.stringify(doc));
  } catch {
    /* storage full — siblings stay in memory for this session */
  }
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<TinyTableState>(() => initialState());
  const [hydrated, setHydrated] = useState(false);
  const [, setTick] = useState(0);
  const [childrenDocs, setChildrenDocs] = useState<ChildrenDoc>({ activeId: "", docs: {} });

  const [lastSeenAt, setLastSeenAt] = useState<string | null>(null);

  useEffect(() => {
    const loaded = loadState();
    // One analytics id per browser, shared by every sibling profile.
    let deviceId = loaded.deviceId;
    try {
      deviceId = window.localStorage.getItem(DEVICE_KEY) || loaded.deviceId;
      window.localStorage.setItem(DEVICE_KEY, deviceId);
    } catch {
      /* storage unavailable */
    }
    setTrackDeviceId(deviceId);
    try {
      const prev = window.localStorage.getItem(LAST_SEEN_KEY);
      setLastSeenAt(prev && /^\d{4}-\d{2}-\d{2}$/.test(prev) ? prev : null);
      window.localStorage.setItem(LAST_SEEN_KEY, localIsoDate());
    } catch {
      /* storage unavailable */
    }
    const kids = loadChildren();
    kids.docs[loaded.childId] = loaded;
    kids.activeId = loaded.childId;
    saveChildren(kids);
    setChildrenDocs(kids);
    setState(loaded);
    setHydrated(true);
    // Ask the browser not to evict this site's storage under pressure.
    void navigator.storage?.persist?.().catch(() => undefined);
  }, []);

  // Re-render once a minute so a session left open across midnight promotes
  // tomorrow's plan on time.
  useEffect(() => {
    const t = window.setInterval(() => setTick((x) => x + 1), 60_000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      // Keep this child's snapshot in the siblings doc so switching is lossless.
      const kids = loadChildren();
      const changed = kids.docs[state.childId] !== state;
      kids.docs[state.childId] = state;
      kids.activeId = state.childId;
      saveChildren(kids);
      if (changed) setChildrenDocs(kids);
    } catch {
      // storage full/blocked — the app still works in-memory
    }
  }, [state, hydrated]);

  const today = localIsoDate();

  const patch = useCallback((fn: (s: TinyTableState) => TinyTableState) => {
    setState((s) => fn(s));
  }, []);

  // The day arrives: tomorrow's table becomes today's, and its shopping
  // list is consumed.
  useEffect(() => {
    if (!hydrated) return;
    patch((s) => promoteIfDue(s, today));
  }, [hydrated, today, patch, state.tomorrowPlan]);

  const api = useMemo<AppStateCtx>(() => {
    const planHistoryEntries = (plan: DayPlan, action: PlanHistoryEntry["action"] = "served"): PlanHistoryEntry[] =>
      (Object.keys(plan.meals) as MealSlot[])
        .filter((slot) => plan.meals[slot] != null)
        .map((slot) => ({
          date: plan.date,
          mealSlot: slot,
          recipeId: plan.meals[slot]!.recipeId,
          action,
        }));

    return {
      state,
      hydrated,
      setProfile: (p) =>
        patch((s) => ({ ...s, profile: p, onboardedAt: s.onboardedAt ?? today })),
      updateProfile: (p) => patch((s) => (s.profile ? { ...s, profile: { ...s.profile, ...p } } : s)),
      acceptConsent: () => patch((s) => ({ ...s, consentAcceptedAt: today })),
      setPlan: (plan) =>
        patch((s) => ({
          ...s,
          plan,
          // Refused slots from a previous same-day plan stay refused in history.
          history: [...planHistoryEntries(plan), ...s.history].slice(0, 400),
        })),
      clearPlan: () => patch((s) => ({ ...s, plan: null })),
      swapMealInPlan: (slot, pick) =>
        patch((s) => {
          if (!s.plan) return s;
          const meals = { ...s.plan.meals, [slot]: pick };
          const removed = s.plan.meals[slot];
          const entry: PlanHistoryEntry | null =
            removed && removed.recipeId !== pick?.recipeId
              ? { date: s.plan.date, mealSlot: slot, recipeId: removed.recipeId, action: "rejected" as const }
              : null;
          return {
            ...s,
            plan: { ...s.plan, meals },
            history: entry ? [entry, ...s.history] : s.history,
          };
        }),
      logHistory: (entries) => patch((s) => ({ ...s, history: [...entries, ...s.history].slice(0, 400) })),
      logMeal: (input) => {
        const log: MealLog = {
          id: makeId(),
          createdAt: new Date().toISOString(),
          ...input,
        };
        patch((s) => {
          // One log per (date, slot): a re-log replaces the previous one.
          const logs = [
            log,
            ...s.logs.filter((l) => !(l.date === input.date && l.mealSlot === input.mealSlot && l.id !== log.id)),
          ].slice(0, 2000);
          const pick = s.plan?.meals[input.mealSlot as MealSlot];
          const historyEntry: PlanHistoryEntry | null = pick
            ? {
                date: input.date,
                mealSlot: input.mealSlot as MealSlot,
                recipeId: pick.recipeId,
                action: input.amount === "none" ? "rejected" : "served",
              }
            : null;
          // Maintenance (TT-12): remember when each allergen group in this
          // meal was last served, so a tip can nudge "egg in 9 days?".
          const recipe = input.recipeId ? RECIPES.find((r) => r.id === input.recipeId) : null;
          const servedGroups = new Set<AllergenGroup>();
          for (const id of [...(recipe?.ingredients.map((i) => i.foodId) ?? []), ...input.foodIds]) {
            const g = foodIndex().get(id)?.allergenGroup;
            if (g) servedGroups.add(g);
          }
          const exposures = servedGroups.size
            ? s.exposures.map((e) => (servedGroups.has(e.group) && input.amount !== "none" ? { ...e, lastServedDate: input.date } : e))
            : s.exposures;
          // Learning loop (TT-03): loved ≥2 → liked, refused ≥2 → disliked,
          // applied to the profile right away so the next plan uses it.
          let profile = s.profile;
          let learned = s.learned;
          if (profile) {
            const result = learnedFromLogs(logs, profile, new Date(input.date + "T12:00:00"));
            const changes = result.changes.filter((c) => !s.unlearned.includes(c.foodId));
            if (changes.length > 0) {
              profile = {
                ...profile,
                likedFoodIds: result.likedFoodIds.filter((id) => !s.unlearned.includes(id)),
                dislikedFoodIds: result.dislikedFoodIds.filter((id) => !s.unlearned.includes(id)),
              };
              learned = [
                ...changes.map((c) => ({ id: makeId(), foodId: c.foodId, kind: c.kind, date: input.date })),
                ...s.learned,
              ].slice(0, 100);
            }
          }
          return {
            ...s,
            logs,
            exposures,
            profile,
            learned,
            history: historyEntry ? [historyEntry, ...s.history].slice(0, 400) : s.history,
          };
        });
        return log;
      },
      updateLog: (id, p) =>
        patch((s) => ({ ...s, logs: s.logs.map((l) => (l.id === id ? { ...l, ...p } : l)) })),
      removeLog: (id) => patch((s) => ({ ...s, logs: s.logs.filter((l) => l.id !== id) })),
      logFor: (date, slot) => state.logs.find((l) => l.date === date && l.mealSlot === slot) ?? null,
      markServed: (slot) =>
        patch((s) => {
          const pick = s.plan?.meals[slot];
          if (!pick || !s.plan) return s;
          const entry: PlanHistoryEntry = { date: s.plan.date, mealSlot: slot, recipeId: pick.recipeId, action: "served" };
          return { ...s, history: [entry, ...s.history].slice(0, 400) };
        }),
      rejectMeal: (slot) =>
        patch((s) => {
          const pick = s.plan?.meals[slot];
          if (!pick || !s.plan) return s;
          const entry: PlanHistoryEntry = { date: s.plan.date, mealSlot: slot, recipeId: pick.recipeId, action: "rejected" };
          const rejected =
            s.rejected?.date === s.plan.date
              ? { date: s.plan.date, slots: [...new Set([...s.rejected.slots, slot])] }
              : { date: s.plan.date, slots: [slot] };
          return { ...s, history: [entry, ...s.history].slice(0, 400), rejected };
        }),
      undoReject: (slot) =>
        patch((s) => {
          if (!s.rejected) return s;
          const slots = s.rejected.slots.filter((x) => x !== slot);
          const idx = s.history.findIndex(
            (h) => h.date === today && h.mealSlot === slot && h.action === "rejected",
          );
          const history = idx >= 0 ? [...s.history.slice(0, idx), ...s.history.slice(idx + 1)] : s.history;
          return { ...s, rejected: slots.length > 0 ? { ...s.rejected, slots } : null, history };
        }),
      introduceAllergen: (group, date = today) =>
        patch((s) => {
          const existing = s.exposures.find((e) => e.group === group);
          if (existing && existing.status === "observing") return s;
          const next = existing
            ? s.exposures.map((e) => (e.group === group ? { ...e, group, firstTriedDate: date, status: "observing" as const } : e))
            : [...s.exposures, { group, firstTriedDate: date, status: "observing" as const }];
          return { ...s, exposures: next };
        }),
      resolveAllergen: (group, status, note) =>
        patch((s) => ({
          ...s,
          // Upsert: a reaction can be logged for a group never formally started.
          exposures: s.exposures.some((e) => e.group === group)
            ? s.exposures.map((e) =>
                e.group === group ? { ...e, status, resolvedAt: today, ...(note !== undefined ? { note } : {}) } : e,
              )
            : [...s.exposures, { group, firstTriedDate: today, status, resolvedAt: today, ...(note !== undefined ? { note } : {}) }],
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
      tomorrowPlan: state.tomorrowPlan,
      setTomorrowPlan: (plan) => patch((s) => ({ ...s, tomorrowPlan: plan, shopping: { date: plan.date, checked: [] } })),
      swapTomorrowMeal: (slot, pick) =>
        patch((s) =>
          s.tomorrowPlan ? { ...s, tomorrowPlan: { ...s.tomorrowPlan, meals: { ...s.tomorrowPlan.meals, [slot]: pick } } } : s,
        ),
      clearTomorrowPlan: () => patch((s) => ({ ...s, tomorrowPlan: null, shopping: null })),
      shoppingChecked: state.shopping?.checked ?? [],
      toggleShoppingCheck: (foodId) =>
        patch((s) =>
          s.shopping
            ? {
                ...s,
                shopping: {
                  ...s.shopping,
                  checked: s.shopping.checked.includes(foodId)
                    ? s.shopping.checked.filter((x) => x !== foodId)
                    : [...s.shopping.checked, foodId],
                },
              }
            : s,
        ),
      shoppingAddToPantry: (foodIds) => patch((s) => ({ ...s, pantryFoodIds: [...new Set([...s.pantryFoodIds, ...foodIds])] })),
      rejectedToday: state.rejected?.date === today ? state.rejected.slots : [],
      isRejected: (slot) => state.rejected?.date === today && state.rejected.slots.includes(slot),
      dismissPraise: () => patch((s) => ({ ...s, praise: { ...s.praise, dismissedOn: today } })),
      setLastStreak: (n) => patch((s) => ({ ...s, praise: { ...s.praise, lastStreak: Math.max(n, s.praise.lastStreak) } })),
      learned: state.learned,
      undoLearned: (id) =>
        patch((s) => {
          const entry = s.learned.find((l) => l.id === id);
          if (!entry || !s.profile) return s;
          return {
            ...s,
            learned: s.learned.filter((l) => l.id !== id),
            unlearned: [...new Set([...s.unlearned, entry.foodId])],
            profile:
              entry.kind === "like"
                ? { ...s.profile, likedFoodIds: s.profile.likedFoodIds.filter((x) => x !== entry.foodId) }
                : { ...s.profile, dislikedFoodIds: s.profile.dislikedFoodIds.filter((x) => x !== entry.foodId) },
          };
        }),
      lastSeenAt,
      replaceState: (next) => setState({ ...initialState(), ...withoutRetiredKeys(next), version: 2 }),
      mode: state.mode?.kind ?? null,
      setMode: (kind) => patch((s) => ({ ...s, mode: kind ? { kind, since: today } : null })),
      daycare: state.daycare,
      setDaycare: (d) => patch((s) => ({ ...s, daycare: d })),
      allergenOrder: state.allergenOrder,
      setAllergenOrder: (order) => patch((s) => ({ ...s, allergenOrder: order })),
      lapse: state.lapse,
      setLapse: (l) => patch((s) => ({ ...s, lapse: l })),
      children: Object.values(childrenDocs.docs)
        .map((d) => ({ id: d.childId, name: d.profile?.name || "New baby", birthDate: d.profile?.birthDate ?? "", onboarded: !!d.profile }))
        .sort((a, b) => Number(b.onboarded) - Number(a.onboarded)),
      currentChildId: state.childId,
      switchChild: (id) => {
        if (id === state.childId) return;
        const kids = loadChildren();
        kids.docs[state.childId] = state;
        const next = kids.docs[id];
        if (!next) return;
        kids.activeId = id;
        saveChildren(kids);
        setChildrenDocs(kids);
        setState(withoutRetiredKeys(next));
      },
      startNewChild: () => {
        const kids = loadChildren();
        kids.docs[state.childId] = state;
        saveChildren(kids);
        setChildrenDocs(kids);
        setState(initialState());
      },
      removeChild: (id) => {
        const kids = loadChildren();
        delete kids.docs[id];
        if (kids.activeId === id) kids.activeId = Object.keys(kids.docs)[0] ?? "";
        saveChildren(kids);
        setChildrenDocs(kids);
        if (id === state.childId) setState(kids.activeId ? withoutRetiredKeys(kids.docs[kids.activeId]) : initialState());
      },
      earnPraise: (tiers) =>
        patch((s) => ({
          ...s,
          praise: { ...s.praise, earned: [...new Set([...s.praise.earned, ...tiers])].sort((a, b) => a - b) },
        })),
      reset: () => setState(initialState()),
    };
  }, [state, hydrated, patch, today, childrenDocs, lastSeenAt]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useApp(): AppStateCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useApp must be used inside AppStateProvider");
  return ctx;
}
