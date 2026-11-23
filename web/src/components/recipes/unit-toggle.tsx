"use client";

import { useApp } from "@/lib/app-state";

export function UnitToggle() {
  const { state, hydrated, setProfile } = useApp();
  const profile = state.profile;
  if (!hydrated || !profile) return null;
  const units = profile.units;
  return (
    <button
      type="button"
      onClick={() => setProfile({ ...profile, units: units === "us" ? "metric" : "us" })}
      aria-label={"Switch to " + (units === "us" ? "grams and millilitres" : "cups and ounces")}
      title={units === "us" ? "Showing cups and ounces. Tap for grams." : "Showing grams and millilitres. Tap for cups."}
      className="nums inline-flex h-9 items-center gap-1.5 rounded-lg border border-line-strong bg-card px-3.5 text-[12px] font-medium text-ink-soft transition-colors hover:border-ink-soft hover:text-ink no-print"
    >
      <span className={units === "us" ? "text-ink" : ""}>cups</span>
      <span aria-hidden>/</span>
      <span className={units === "metric" ? "text-ink" : ""}>g</span>
    </button>
  );
}
