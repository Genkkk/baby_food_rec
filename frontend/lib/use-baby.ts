"use client";

import { useCallback, useEffect, useState } from "react";

import type { Baby } from "./types";
import { ApiError, api } from "./api";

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
 */
export interface UseBaby {
  baby: Baby | null;
  loading: boolean;
  error: Error | null;
  refetch: () => void;
}

export function useBaby(): UseBaby {
  const [baby, setBaby] = useState<Baby | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setBaby(await api.getBaby());
    } catch (e) {
      // 404 "No baby found" → no baby yet (not a hard error); anything else is
      // a real failure the caller may want to surface.
      if (e instanceof ApiError && e.status === 404) {
        setBaby(null);
      } else {
        setError(e as Error);
        setBaby(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { baby, loading, error, refetch: load };
}
