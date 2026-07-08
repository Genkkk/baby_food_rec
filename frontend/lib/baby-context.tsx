"use client";

import { createContext, useContext, type ReactNode } from "react";

import { useBaby, type UseBaby } from "./use-baby";

/**
 * Shared baby-profile context (P5c final-review fix C1).
 *
 * WHY THIS EXISTS:
 * The `(app)` layout and the `/profile` page previously each called
 * `useBaby()` — two INDEPENDENT instances. In Next's App Router the layout
 * persists across client-side navigation (it does NOT remount on
 * `router.push`), and `useBaby` only fetches once on mount. So after a new
 * user created a baby on `/profile` and we `router.push("/")`, the layout's
 * STALE instance still had `baby=null` → the no-baby gate redirected back to
 * `/profile`, trapping the user on the onboarding page until a full page
 * reload. That broke the very onboarding flow P5c exists to fix.
 *
 * THE FIX:
 * A single `BabyProvider`, mounted high in the `(app)` layout, owns the baby
 * state via one `useBaby()` call. The layout's no-baby gate AND `/profile`
 * (including `CreateBabyForm`) read from the SAME context via `useBabyCtx()`.
 * So when `CreateBabyForm` calls `refetch()` after a successful create, the
 * layout's `baby` becomes non-null BEFORE `router.push("/")` runs → the gate
 * passes and the user lands on today.
 *
 * Bonus: this also kills the duplicate `/api/baby` fetch that `/profile`
 * used to trigger (the layout + page each fired one) — one shared load now.
 *
 * `useBaby` (lib/use-baby.ts) is kept as the internal hook the provider
 * composes; this module is the single source of truth every consumer reaches
 * for via `useBabyCtx()`.
 */
const BabyContext = createContext<UseBaby | null>(null);

export function BabyProvider({ children }: { children: ReactNode }) {
  const value = useBaby();
  return (
    <BabyContext.Provider value={value}>{children}</BabyContext.Provider>
  );
}

/**
 * Read the shared baby profile. Must be called inside `<BabyProvider>` (the
 * `(app)` layout mounts one). Returns the same `{baby, loading, error,
 * refetch}` shape as the underlying hook so callers can drive loading/error
 * branches and refresh after a create/update.
 */
export function useBabyCtx(): UseBaby {
  const ctx = useContext(BabyContext);
  if (!ctx) {
    throw new Error("useBabyCtx must be used within <BabyProvider>");
  }
  return ctx;
}
