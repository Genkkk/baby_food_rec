"use client";

import { useApp } from "@/lib/app-state";

/**
 * US-33/34: dual-unit amount. The profile's preferred unit system renders
 * first and bold; the other follows in parentheses. Reads the live profile
 * so a toggle in Settings flips every recipe instantly, no reload.
 */
export function Amount({ us, metric }: { us: string; metric: string }) {
  const { state } = useApp();
  const units = state.profile?.units ?? "us";
  const primary = units === "us" ? us : metric;
  const secondary = units === "us" ? metric : us;
  return (
    <span className="shrink-0 text-right text-xs font-semibold text-ink-soft tabular-nums">
      {primary}
      <br />
      <span className="text-ink-faint">({secondary})</span>
    </span>
  );
}
