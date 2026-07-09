"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { Baby } from "./types";
import { ApiError, api } from "./api";
import { useAuth } from "./auth";

/**
 * First-run onboarding hook (P5c Task 2).
 *
 * Resolves the current user's baby profile once on mount so the app shell can
 * gate the experience: a user without a baby is redirected to `/profile` to
 * create one before any other surface (e.g. today) renders — otherwise the
 * today page would surface a permanent 加载失败.
 *
 * `GET /api/baby` returns `404` when the user has no baby yet; that is treated
 * as `baby = null` (NOT an error) so callers can distinguish "no baby, show the
 * create form" from "the request genuinely failed". Any other failure surfaces
 * as `error` with `baby = null`.
 *
 * `refetch` re-runs the load (used by `/profile`'s error retry and could be
 * used to refresh after a create/update without a full navigation).
 *
 * TWO HARDENINGS live here:
 *
 *  1. TOKEN GATE. The fetch is gated on `useAuth().token`. Without it, a
 *     logged-out user landing on a protected route would trigger a wasted
 *     `GET /api/baby` 401 the instant `BabyProvider` mounts (the provider sits
 *     ABOVE the `(app)` layout's auth gate, so its mount effect fires before
 *     `redirect('/login')` can prevent it). With no token we rest at
 *     `{baby:null, loading:false, error:null}` and fetch nothing; once a token
 *     appears (auth resolves) the effect re-runs and fetches.
 *
 *  2. IN-FLIGHT DEDUPE. A `useRef` holds the current load promise; a second
 *     `load()`/`refetch()` while one is in flight rides that same promise
 *     instead of starting a new request. This collapses React StrictMode's
 *     dev-only double-invoked mount effect (one network call per mount) and
 *     protects against concurrent `refetch()` from multiple consumers.
 */
export interface UseBaby {
  baby: Baby | null;
  loading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
}

export function useBaby(): UseBaby {
  const { token } = useAuth();
  const [baby, setBaby] = useState<Baby | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  // Holds the in-flight load promise so concurrent callers dedupe onto it.
  // Cleared on settle so the next refetch starts a fresh request.
  const inflightRef = useRef<Promise<void> | null>(null);

  // Re-arm on token change DURING RENDER (not in an effect). Effects run AFTER
  // render; without this, the render where a token first appears would briefly
  // expose the stale `loading=false + baby=null` left by the no-token path, and
  // the `(app)` layout's no-baby gate would trip a premature `/profile`
  // redirect before the fetch effect even starts. Re-arming synchronously means
  // the gate sees `loading=true` on that very render. This is React's
  // documented "adjust state when a value changes" pattern; the ref check
  // guarantees it only fires on an actual change (no loop). `prevTokenRef` is
  // seeded with the first token so no spurious reset fires on mount.
  const prevTokenRef = useRef<string | null>(token);
  if (prevTokenRef.current !== token) {
    prevTokenRef.current = token;
    setBaby(null);
    setError(null);
    // Only raise loading for an incoming token; a token going away (logout)
    // is handled by the no-token branch below, and the (app) layout's auth
    // gate redirects to /login before any baby-gated surface reads this.
    if (token) setLoading(true);
  }

  const load = useCallback(async (): Promise<void> => {
    // No token yet (logged out, or auth still resolving): nothing to fetch.
    // The (app) layout's auth guard redirects to /login before any baby-gated
    // surface renders, so rest at baby=null, loading=false, error=null.
    if (!token) {
      setBaby(null);
      setError(null);
      setLoading(false);
      return;
    }
    // Dedupe: a load is already in flight — ride it instead of firing another.
    if (inflightRef.current) return inflightRef.current;

    const p = (async () => {
      setLoading(true);
      setError(null);
      try {
        setBaby(await api.getBaby());
      } catch (e) {
        // 404 "No baby found" → no baby yet (not a hard error); anything else
        // is a real failure the caller may want to surface.
        if (e instanceof ApiError && e.status === 404) {
          setBaby(null);
        } else {
          setError(e as Error);
          setBaby(null);
        }
      } finally {
        setLoading(false);
      }
    })();
    inflightRef.current = p;
    // Free the slot once settled so the next refetch starts a fresh request.
    void p.finally(() => {
      inflightRef.current = null;
    });
    return p;
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  return { baby, loading, error, refetch: load };
}
