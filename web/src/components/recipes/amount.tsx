"use client";

import { useApp } from "@/lib/app-state";

export function Amount({ us, metric }: { us: string; metric: string }) {
  const { state } = useApp();
  const units = state.profile?.units ?? "us";
  const primary = units === "us" ? us : metric;
  const secondary = units === "us" ? metric : us;
  return (
    <span className="nums shrink-0 text-right text-[13px] text-ink">
      {primary}
      <span className="block text-[12px] text-ink-faint">{secondary}</span>
    </span>
  );
}
