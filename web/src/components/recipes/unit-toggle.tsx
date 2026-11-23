"use client";

import { useApp } from "@/lib/app-state";

/** One-tap unit switcher (US-34) — persists to the profile, flips every amount live. */
export function UnitToggle() {
  const { state, hydrated, setProfile } = useApp();
  const profile = state.profile;
  if (!hydrated) return null;
  if (!profile) return null;
  const units = profile.units;
  return (
    <button
      type="button"
      onClick={() => setProfile({ ...profile, units: units === "us" ? "metric" : "us" })}
      aria-label={"Switch to " + (units === "us" ? "grams and millilitres" : "cups and ounces")}
      title={units === "us" ? "Showing cups & oz — tap for grams & ml" : "Showing grams & ml — tap for cups & oz"}
      className="inline-flex items-center gap-1.5 rounded-full border-2 border-line bg-card px-4 py-2 text-sm font-bold text-ink-soft transition-colors hover:border-line-strong hover:text-ink no-print"
    >
      <span className={units === "us" ? "text-ink" : "text-ink-faint"}>US</span>
      <span className="text-ink-faint" aria-hidden>→</span>
      <span className={units === "metric" ? "text-ink" : "text-ink-faint"}>g/ml</span>
    </button>
  );
}
