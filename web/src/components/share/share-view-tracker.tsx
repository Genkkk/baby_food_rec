"use client";

import { useEffect } from "react";
import { track } from "@/lib/track";

/**
 * Counts a caregiver-page view (TT-06's metric) from the public /s/<token>
 * page. Only primitives leave the device — never the token, never the baby.
 */
export function ShareViewTracker({ days, host }: { days: number; host: boolean }) {
  useEffect(() => {
    track("share_viewed", { days, host });
  }, [days, host]);
  return null;
}
