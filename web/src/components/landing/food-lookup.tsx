"use client"; import { useMemo, useState } from "react";
import Link from "next/link";
import { FOODS } from "@/data/foods";
import { useApp } from "@/lib/app-state";
import { ALLERGEN_LABELS, type ChokingHazard } from "@/lib/domain/types";
import { Search, ShieldCheck, ShieldAlert, Info } from "lucide-react"; const HAZARD_LABEL: Record<ChokingHazard, string> = { none: "Low choking risk when served as described", needs_processing: "Choking risk unless puréed, mashed or grated", age_shape_rule: "Needs a specific safe cut",
}; export function FoodLookup() { const { state, hydrated } = useApp(); const [q, setQ] = useState(""); const profile = hydrated ? state.profile : null; const ageMonths = profile ? ageOf(profile.birthDate) : null; const results = useMemo(() => { const query = q.trim().toLowerCase(); if (!query) return []; return FOODS.filter((f) => f.name.toLowerCase().includes(query)).sort((a, b) => a.name.localeCompare(b.name)).slice(0, 6);
  }, [q]); return (
    <section id="lookup" className="mx-auto max-w-3xl px-4 py-16 sm:px-6 md:py-20">
      <h2 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl"> Can baby eat </h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft"> Type a food. Get the safe age, allergen group and exact cut before it reaches the tray. Free, no account. </p>

      <div className="relative mt-5">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="grape, strawberry, salmon" className="field pl-10" aria-label="Look up a food" autoComplete="off" spellCheck={false}
        /> </div>

      {q.trim() && results.length === 0 && (
        <p className="mt-3 text-sm text-ink-faint"> Not in the library yet. Try a simpler word, or{" "}
          <Link href="/recipes" className="font-medium text-ink underline underline-offset-2">browse all recipes</Link>. </p>
      )}

      <ul className="mt-3 divide-y divide-line rounded-xl border border-line bg-card" aria-live="polite">
        {results.map((f) => { const tooYoung = ageMonths !== null && ageMonths < f.minAgeMonths; const avoided = f.allergenGroup != null && profile?.allergenAvoid.includes(f.allergenGroup); const blocked = tooYoung || avoided; return (
            <li key={f.id} className="flex gap-3 px-4 py-3">
              <span className="mt-0.5 shrink-0 text-ink-faint" aria-hidden>
                {blocked ? <ShieldAlert className="h-4 w-4 text-berry" /> : <ShieldCheck className="h-4 w-4 text-sage-deep" />} </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-ink">{f.name}</p>
                  <span className="nums text-xs text-ink-faint">from {f.minAgeMonths} mo</span>
                  {f.allergenGroup && (
                    <span className="rounded-full bg-berry-soft px-2 py-0.5 text-[11px] font-medium text-berry">{ALLERGEN_LABELS[f.allergenGroup]}</span>
                  )} </div>
                <p className={"mt-1 text-[13px] leading-relaxed " + (blocked ? "font-medium text-berry" : "text-ink-soft")}>
                  {blocked
                    ? avoided
                      ? "On your avoid list. Never suggested for " + profile!.name + "."
                      : "Wait until " + f.minAgeMonths + " months. " + profile!.name + " is " + ageMonths + "."
                    : HAZARD_LABEL[f.chokingHazard]} </p>
                {f.chokingHazard !== "none" && f.shapeRule && (
                  <p className="mt-1.5 flex gap-1.5 rounded-lg bg-amber-soft px-3 py-2 text-[13px] leading-relaxed text-amber-deep">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                    {f.shapeRule} </p>
                )}
                {f.notes && <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">{f.notes}</p>} </div> </li>
          );
        })} </ul>

      {!profile && q.trim() && (
        <p className="mt-3 text-xs text-ink-faint"> Showing generic age bands.{" "}
          <Link href="/onboarding" className="font-medium text-ink underline underline-offset-2">Set up your baby</Link> for exact verdicts. </p>
      )} </section>
  );
} function ageOf(birthDate: string): number { const b = new Date(birthDate + "T00:00:00Z"); const t = new Date(); let m = (t.getUTCFullYear() - b.getUTCFullYear()) * 12 + (t.getUTCMonth() - b.getUTCMonth()); if (t.getUTCDate() < b.getUTCDate()) m -= 1; return Math.max(m, 0);
}
