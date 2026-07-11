"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { api } from "./api";
import { useAuth } from "./auth";

/**
 * Shared quota context (journey-UX Task 3).
 *
 * WHY THIS EXISTS:
 * The「今日剩余 N 次」 indicator used to live ONLY inside the today page's
 * `TodayContent`, so it was invisible whenever the user was on /profile or
 * /by-ingredients, or stuck in any non-ready today state (loading / error /
 * empty / quota-exhausted / no-baby). A mom who'd spent her 3 free calls had
 * no way to see that until she tried again and hit a 402. This provider owns
 * ONE fetch of `GET /api/credits/remaining` on mount and feeds a PERSISTENT
 * indicator rendered in the desktop top-header and a slim strip above the
 * mobile bottom-nav, so quota is visible on every app page/state.
 *
 * THE DESIGN (mirrors `BabyProvider` + `useBaby`):
 *   - TOKEN GATE. The fetch is gated on `useAuth().token`. The provider is
 *     mounted inside `AppShell`'s protected return (after the auth + baby
 *     gates), so a token is guaranteed by construction — but gating anyway
 *     keeps the provider safe if it's ever mounted higher and avoids a wasted
 *     401 during the brief window before auth resolves. With no token we rest
 *     at `{remaining:null, loading:false}` and fetch nothing.
 *   - IN-FLIGHT DEDUPE. A `useRef` holds the current load promise; a second
 *     `load()`/`refresh()` while one is in flight rides that same promise
 *     instead of starting a new request. Collapses React StrictMode's dev-only
 *     double-invoked mount effect (one network call per mount) and protects
 *     against concurrent `refresh()` from multiple consumers.
 *   - `setRemaining(n)` is the sync primitive. After a successful
 *     recommend/swap/by-ingredients response the caller hands the response's
 *     `remaining_free_calls` here so the indicator updates instantly without a
 *     refetch; on a caught 402 the caller hands `0`. This is what keeps the
 *     persistent indicator in lock-step with each metered call.
 *
 * `remaining` starts at `null` and only becomes a number once the first fetch
 * resolves (or a `setRemaining` lands). Consumers render a subtle skeleton
 * (NOT a flash of 0) while `remaining === null || loading`.
 */
export interface QuotaState {
  /** Free calls remaining today. `null` until the first fetch resolves. */
  remaining: number | null;
  /** Daily free-call cap (for progress/progress-copy if ever needed). */
  daily: number;
  /** True while the initial/refresh fetch is in flight. */
  loading: boolean;
  /** Sync primitive: set remaining after a metered call (or 0 on a 402). */
  setRemaining: (n: number) => void;
  /** Explicit re-pull of `/api/credits/remaining`. */
  refresh: () => Promise<void>;
}

const QuotaContext = createContext<QuotaState | null>(null);

export function QuotaProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();

  const [remaining, setRemainingState] = useState<number | null>(null);
  const [daily, setDaily] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  // Holds the in-flight load promise so concurrent callers dedupe onto it.
  // Cleared on settle so the next refresh starts a fresh request.
  const inflightRef = useRef<Promise<void> | null>(null);

  // Re-arm on token change DURING RENDER (not in an effect) — same rationale
  // as `useBaby`: the render where a token first appears would otherwise briefly
  // expose the stale `loading=false + remaining=null` left by the no-token
  // path, flashing the skeleton's fallback state. Re-arming synchronously means
  // consumers see `loading=true` on that very render. The ref check guarantees
  // it only fires on an actual change (no loop). `prevTokenRef` is seeded with
  // the first token so no spurious reset fires on mount.
  const prevTokenRef = useRef<string | null>(token);
  if (prevTokenRef.current !== token) {
    prevTokenRef.current = token;
    setRemainingState(null);
    // Only raise loading for an incoming token; a token going away (logout) is
    // handled by the no-token branch below, and AppShell's auth gate redirects
    // to /login before any quota-gated surface reads this.
    if (token) setLoading(true);
  }

  const load = useCallback(async (): Promise<void> => {
    // No token yet (logged out, or auth still resolving): nothing to fetch.
    // AppShell's auth guard redirects to /login before any quota-gated surface
    // renders, so rest at remaining=null, loading=false.
    if (!token) {
      setRemainingState(null);
      setLoading(false);
      return;
    }
    // Dedupe: a load is already in flight — ride it instead of firing another.
    if (inflightRef.current) return inflightRef.current;

    const p = (async () => {
      setLoading(true);
      try {
        const res = await api.getRemaining();
        setRemainingState(res.remaining_free_calls);
        setDaily(res.daily_free_calls);
      } catch {
        // Quota is decorative — it must never block the app. On failure we
        // leave `remaining` at null so consumers keep showing the skeleton
        // (not a misleading 0). The next `setRemaining` from a metered call
        // or a `refresh()` will recover the live value.
        setRemainingState(null);
      } finally {
        setLoading(false);
      }
    })();
    inflightRef.current = p;
    // Free the slot once settled so the next refresh starts a fresh request.
    void p.finally(() => {
      inflightRef.current = null;
    });
    return p;
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const setRemaining = useCallback((n: number) => {
    setRemainingState(n);
  }, []);

  return (
    <QuotaContext.Provider
      value={{ remaining, daily, loading, setRemaining, refresh: load }}
    >
      {children}
    </QuotaContext.Provider>
  );
}

/**
 * Read the shared quota state. Must be called inside `<QuotaProvider>` (the
 * `(app)` layout mounts one inside `AppShell`'s protected return). Use
 * `remaining` to render the indicator, `setRemaining` to sync after a metered
 * call, and `refresh` to force a re-pull.
 */
export function useQuota(): QuotaState {
  const ctx = useContext(QuotaContext);
  if (!ctx) {
    throw new Error("useQuota must be used within <QuotaProvider>");
  }
  return ctx;
}
