"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { FOODS } from "@/data/foods";
import { useApp } from "@/lib/app-state";
import { ALLERGEN_LABELS, type ChokingHazard } from "@/lib/domain/types";
import { Search, ShieldCheck, ShieldAlert, Lightbulb } from "lucide-react";

/**
 * US-18: free "can baby eat X?" lookup. Works without a profile (generic
 * age bands) and gets precise with one. Surfaces min age, allergen group,
 * choking shape rule and the safety note — the thing parents actually
 * Google at 6pm.
 */

const HAZARD_LABEL: Record<ChokingHazard, { text: string; tone: string }> = {
  none: { text: "Low choking risk when served as described", tone: "bg-sage-soft text-sage-deep" },
  needs_processing: { text: "Choking risk unless puréed, mashed or grated", tone: "bg-honey-soft text-honey-deep" },
  age_shape_rule: { text: "Needs a specific safe cut", tone: "bg-peach-soft text-peach-deep" },
};

export function FoodLookup() {
  const { state, hydrated } = useApp();
  const [q, setQ] = useState("");
  const profile = hydrated ? state.profile : null;
  const ageMonths = profile ? ageOf(profile.birthDate) : null;

  const results = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return [];
    return FOODS.filter((f) => f.name.toLowerCase().includes(query))
      .sort((a, b) => a.name.localeCompare(b.name))
      .slice(0, 6);
  }, [q]);

  return (
    <section id="lookup" className="mx-auto max-w-3xl px-4 pb-20 sm:px-6">
      <div className="text-center">
        <p className="label text-peach-deep">Free instant lookup</p>
        <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Can baby eat…?
        </h2>
        <p className="mt-2 text-sm text-ink-soft">
          Type a food. Get the safe age, allergen group and exact cut — before it hits the tray.
        </p>
      </div>

      <div className="relative mt-6">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Try “grape”, “strawberry”, “salmon”…"
          className="field pl-11 text-base font-semibold"
          aria-label="Look up a food"
          autoComplete="off"
          spellCheck={false}
        />
      </div>

      {q.trim() && results.length === 0 && (
        <p className="card mt-3 px-5 py-4 text-center text-sm text-ink-faint">
          Not in the library yet — try a simpler word, or{" "}
          <Link href="/recipes" className="squiggle font-bold text-ink">browse all recipes</Link>.
        </p>
      )}

      <ul className="mt-3 space-y-2" aria-live="polite">
        {results.map((f) => {
          const tooYoung = ageMonths !== null && ageMonths < f.minAgeMonths;
          const avoided = f.allergenGroup != null && profile?.allergenAvoid.includes(f.allergenGroup);
          const blocked = tooYoung || avoided;
          return (
            <li key={f.id} className="card-lift card flex flex-wrap items-start gap-3 p-4">
              <span className="mt-0.5 text-2xl" aria-hidden>
                {blocked ? "⏸️" : "✅"}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-display text-lg font-bold text-ink">{f.name}</p>
                  <span className="label rounded-full bg-bg-warm px-2.5 py-0.5 text-ink-soft">from {f.minAgeMonths} mo</span>
                  {f.allergenGroup && (
                    <span className="label rounded-full bg-rose-soft px-2.5 py-0.5 text-rose">{ALLERGEN_LABELS[f.allergenGroup]}</span>
                  )}
                </div>
                {blocked ? (
                  <p className="mt-1.5 flex items-start gap-1.5 text-sm font-semibold text-rose">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                    {avoided
                      ? "On your avoid list — never suggested for " + profile!.name + "."
                      : "Wait until " + f.minAgeMonths + " months — " + profile!.name + " is " + ageMonths + "."}
                  </p>
                ) : (
                  <p className="mt-1.5 flex items-start gap-1.5 text-sm text-ink-soft">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sage-deep" aria-hidden />
                    {HAZARD_LABEL[f.chokingHazard].text}
                  </p>
                )}
                {f.chokingHazard !== "none" && f.shapeRule && (
                  <p className="mt-1.5 rounded-xl bg-peach-soft/70 px-3 py-2 text-[12px] leading-relaxed text-peach-deep">
                    <Lightbulb className="mr-1 inline h-3.5 w-3.5" aria-hidden />
                    {f.shapeRule}
                  </p>
                )}
                {f.notes && <p className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">{f.notes}</p>}
              </div>
            </li>
          );
        })}
      </ul>

      {!profile && q.trim() && (
        <p className="mt-3 text-center text-xs text-ink-faint">
          Showing generic age bands.{" "}
          <Link href="/onboarding" className="font-bold text-peach-deep">Set up your baby</Link> for exact,
          personalized verdicts.
        </p>
      )}
    </section>
  );
}

function ageOf(birthDate: string): number {
  const b = new Date(birthDate + "T00:00:00Z");
  const t = new Date();
  let m = (t.getUTCFullYear() - b.getUTCFullYear()) * 12 + (t.getUTCMonth() - b.getUTCMonth());
  if (t.getUTCDate() < b.getUTCDate()) m -= 1;
  return Math.max(m, 0);
}
