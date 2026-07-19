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
import type { MembershipStatusResponse, MembershipTier, Plan } from "./types";

/**
 * Membership context (billing v2). Evolves the old `QuotaContext` into the
 * single source of truth for BOTH quota (remaining/daily) AND membership
 * (tier/isVip/expiresAt/plans). Reads `GET /api/membership/status` once on
 * mount (token-gated, in-flight-deduped, re-armed on token change) — same
 * shape as the old `QuotaProvider` so consumers keep `remaining/setRemaining`.
 *
 * WHY THIS REPLACES QuotaContext:
 * The billing-v2 `/api/membership/status` endpoint returns the tier-aware
 * quota (`daily_quota` is 3 for free / 50 for vip) AND the marketing data
 * (tier, expiry, plans) needed by the upcoming upgrade surfaces. Routing both
 * through one provider means a single network request feeds the persistent
 * 「今日剩余 N 次」 indicator AND the nav upgrade button AND the /membership
 * page, with one source of truth for "is this user a VIP?".
 *
 * THE DESIGN (mirrors the old QuotaProvider + BabyProvider):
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
 *
 * FIELD-NAME PARITY WITH QuOTA STATE: `remaining` / `setRemaining` / `loading`
 * / `refresh` keep their old names and semantics so consumer COMPONENT bodies
 * barely change — only the import path + hook name (`useQuota` → `useMembership`).
 * `daily` is kept as an alias for `dailyQuota` so any consumer still reading the
 * old field name keeps working; both expose the same tier-aware cap.
 */
export interface MembershipState {
  /** Membership tier (`"free"` / `"vip"`). Default `"free"` until first fetch. */
  tier: MembershipTier;
  /** Convenience boolean derived from `tier === "vip"`. */
  isVip: boolean;
  /** ISO timestamp; `null` when the user is on the free tier. */
  expiresAt: string | null;
  /** Tier-aware daily cap (3 for free / 50 for vip). */
  dailyQuota: number;
  /** Alias for `dailyQuota` — kept for parity with the old `QuotaContext`. */
  daily: number;
  /** Purchasable plans for the upgrade surfaces (label / price / period). */
  plans: Plan[];
  /** Remaining calls today (null until first fetch resolves). */
  remaining: number | null;
  /** True while the initial/refresh fetch is in flight. */
  loading: boolean;
  /** Sync primitive: set remaining after a metered call (or 0 on a 402). */
  setRemaining: (n: number) => void;
  /** Explicit re-pull of `/api/membership/status`. */
  refresh: () => Promise<void>;
}

const EMPTY: Omit<MembershipState, "setRemaining" | "refresh"> = {
  tier: "free",
  isVip: false,
  expiresAt: null,
  dailyQuota: 3,
  daily: 3,
  plans: [],
  remaining: null,
  loading: true,
};

const MembershipContext = createContext<MembershipState | null>(null);

export function MembershipProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const [state, setState] = useState<Omit<MembershipState, "setRemaining" | "refresh">>(
    EMPTY,
  );
  // Holds the in-flight load promise so concurrent callers dedupe onto it.
  // Cleared on settle so the next refresh starts a fresh request.
  const inflightRef = useRef<Promise<void> | null>(null);

  // Re-arm on token change DURING RENDER (not in an effect) — same rationale
  // as `useBaby` / the old `QuotaProvider`: the render where a token first
  // appears would otherwise briefly expose the stale `loading=false +
  // remaining=null` left by the no-token path, flashing the skeleton's
  // fallback state. Re-arming synchronously means consumers see `loading=true`
  // on that very render. The ref check guarantees it only fires on an actual
  // change (no loop). `prevTokenRef` is seeded with the first token so no
  // spurious reset fires on mount.
  const prevTokenRef = useRef<string | null>(token);
  if (prevTokenRef.current !== token) {
    prevTokenRef.current = token;
    setState((s) => ({ ...s, remaining: null, loading: !!token }));
  }

  const load = useCallback(async (): Promise<void> => {
    // No token yet (logged out, or auth still resolving): nothing to fetch.
    // AppShell's auth guard redirects to /login before any membership-gated
    // surface renders, so rest at remaining=null, loading=false.
    if (!token) {
      setState({ ...EMPTY, loading: false });
      return;
    }
    // Dedupe: a load is already in flight — ride it instead of firing another.
    if (inflightRef.current) return inflightRef.current;

    const p = (async () => {
      setState((s) => ({ ...s, loading: true }));
      try {
        const res: MembershipStatusResponse = await api.getMembershipStatus();
        setState({
          tier: res.tier,
          isVip: res.is_vip,
          expiresAt: res.expires_at,
          dailyQuota: res.daily_quota,
          daily: res.daily_quota,
          plans: res.plans,
          remaining: res.remaining_today,
          loading: false,
        });
      } catch {
        // Decorative — never block. On a REFRESH failure after a prior
        // success we keep the last-known `remaining` (better than flickering
        // the chip back to a skeleton); on a MOUNT failure `remaining` stays
        // at its EMPTY seed (null) so consumers show the skeleton until the
        // next metered call's setRemaining or a successful refresh recovers.
        setState((s) => ({ ...s, loading: false }));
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
    setState((s) => ({ ...s, remaining: n }));
  }, []);

  return (
    <MembershipContext.Provider value={{ ...state, setRemaining, refresh: load }}>
      {children}
    </MembershipContext.Provider>
  );
}

/**
 * Read the shared membership + quota state. Must be called inside
 * `<MembershipProvider>` (the `(app)` layout mounts one inside `AppShell`'s
 * protected return). Use `remaining` to render the persistent indicator,
 * `tier`/`isVip`/`plans` for the upgrade surfaces, `setRemaining` to sync after
 * a metered call, and `refresh` to force a re-pull (e.g. after a successful
 * pay call flips the user to VIP).
 */
export function useMembership(): MembershipState {
  const ctx = useContext(MembershipContext);
  if (!ctx) {
    throw new Error("useMembership must be used within <MembershipProvider>");
  }
  return ctx;
}
