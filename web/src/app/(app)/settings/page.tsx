"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui";
import { useApp } from "@/lib/app-state";
import { ageInMonths } from "@/lib/domain/stages";
import {
  ALLERGEN_GROUPS,
  ALLERGEN_LABELS,
  DIET_STYLE_LABELS,
  type AllergenGroup,
  type BabyProfile,
  type DietStyle,
  type FeedingApproach,
} from "@/lib/domain/types";

export default function SettingsPage() {
  const app = useApp();
  const { state, hydrated, isPro, trialDaysLeft } = app;
  const profile = state.profile;
  const [confirmReset, setConfirmReset] = useState(false);
  const [saved, setSaved] = useState(false);

  if (!hydrated || !profile) {
    return (
      <div className="mx-auto max-w-lg pt-16 text-center">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">Settings</h1>
        <p className="mt-3 text-sm text-ink-soft">Set up your baby first.</p>
        <Link href="/onboarding" className="mt-6 inline-block"><Button>Start setup</Button></Link>
      </div>
    );
  }

  const current: BabyProfile = profile;
  function patch(p: Partial<BabyProfile>) {
    app.setProfile({
      name: p.name ?? current.name,
      birthDate: p.birthDate ?? current.birthDate,
      feedingApproach: p.feedingApproach ?? current.feedingApproach,
      dietStyle: p.dietStyle ?? current.dietStyle,
      allergenAvoid: p.allergenAvoid ?? current.allergenAvoid,
      dislikedFoodIds: p.dislikedFoodIds ?? current.dislikedFoodIds,
      likedFoodIds: p.likedFoodIds ?? current.likedFoodIds,
      units: p.units ?? current.units,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  const age = ageInMonths(profile.birthDate);
  const choice = (on: boolean) =>
    "h-9 rounded-lg border px-3.5 text-[13px] font-medium transition-colors " +
    (on ? "border-clay bg-clay text-white" : "border-line-strong bg-card text-ink-soft hover:border-ink-soft");

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <header className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Settings</h1>
        <span className={"rounded-full px-2.5 py-0.5 text-xs font-medium transition-opacity " + (saved ? "bg-clay-soft text-clay opacity-100" : "opacity-0")} aria-live="polite">Saved</span>
      </header>

      <section>
        <h2 className="text-sm font-semibold text-ink">Baby</h2>
        <div className="mt-3 divide-y divide-line rounded-xl border border-line bg-card">
          <div className="flex flex-wrap items-center gap-3 px-4 py-3">
            <label htmlFor="baby-name" className="w-28 text-sm text-ink-soft">Name</label>
            <input id="baby-name" value={profile.name} maxLength={24} onChange={(e) => patch({ name: e.target.value })} className="field max-w-xs flex-1 py-1.5" autoComplete="off" />
          </div>
          <div className="flex flex-wrap items-center gap-3 px-4 py-3">
            <label htmlFor="birth-date" className="w-28 text-sm text-ink-soft">Birthday</label>
            <input id="birth-date" type="date" value={profile.birthDate} max={new Date().toISOString().slice(0, 10)} onChange={(e) => patch({ birthDate: e.target.value })} className="field py-1.5 [color-scheme:light]" />
            <span className="nums text-xs text-ink-faint">{age} months</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 px-4 py-3">
            <span className="w-28 text-sm text-ink-soft">Feeding</span>
            <div className="flex flex-wrap gap-1.5">
              {(["puree", "blw", "mixed"] as FeedingApproach[]).map((a) => (
                <button key={a} type="button" aria-pressed={profile.feedingApproach === a} onClick={() => patch({ feedingApproach: a })} className={choice(profile.feedingApproach === a)}>
                  {a === "blw" ? "Baby-led" : a === "puree" ? "Spoon-fed" : "Both"}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 px-4 py-3">
            <span className="w-28 text-sm text-ink-soft">Diet</span>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(DIET_STYLE_LABELS) as DietStyle[]).map((d) => (
                <button key={d} type="button" aria-pressed={profile.dietStyle === d} onClick={() => patch({ dietStyle: d })} className={choice(profile.dietStyle === d)}>
                  {d === "none" ? "None" : DIET_STYLE_LABELS[d]}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 px-4 py-3">
            <span className="w-28 text-sm text-ink-soft">Units</span>
            <div className="flex gap-1.5">
              {(["us", "metric"] as const).map((u) => (
                <button key={u} type="button" aria-pressed={profile.units === u} onClick={() => patch({ units: u })} className={choice(profile.units === u)}>
                  {u === "us" ? "Cups and ounces" : "Grams and millilitres"}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section>
        <h2 className="text-sm font-semibold text-ink">Allergies</h2>
        <p className="mt-1 text-[13px] text-ink-soft">Selected groups are blocked from every plan until you change this.</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {ALLERGEN_GROUPS.map((g) => {
            const on = profile.allergenAvoid.includes(g);
            return (
              <button
                key={g}
                type="button"
                aria-pressed={on}
                onClick={() => patch({ allergenAvoid: on ? profile.allergenAvoid.filter((x) => x !== g) : [...profile.allergenAvoid, g] })}
                className={"h-9 rounded-lg border px-3.5 text-[13px] font-medium transition-colors " + (on ? "border-berry bg-berry-soft text-berry" : "border-line-strong bg-card text-ink-soft hover:border-ink-soft")}
              >
                {ALLERGEN_LABELS[g as AllergenGroup]}
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="text-sm font-semibold text-ink">Membership</h2>
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-card px-4 py-3">
          {isPro ? (
            <>
              <span className="rounded-full bg-clay-soft px-2.5 py-0.5 text-xs font-semibold text-clay">Pro</span>
              <span className="nums text-[13px] text-ink-soft">
                {trialDaysLeft !== null ? trialDaysLeft + " trial days left, " : ""}renews {state.entitlement.expiresAt}
              </span>
              <Button variant="ghost" size="sm" onClick={app.downgrade}>Cancel</Button>
            </>
          ) : (
            <>
              <span className="text-[13px] text-ink-soft">Free plan</span>
              <Link href="/pricing"><Button size="sm" variant="secondary">Upgrade</Button></Link>
            </>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-berry/30 p-4">
        <h2 className="text-sm font-semibold text-berry">Reset</h2>
        <p className="mt-1 text-[13px] text-ink-soft">Erases profile, plans, allergen history and pantry from this device.</p>
        {confirmReset ? (
          <div className="mt-3 flex gap-2">
            <Button variant="danger" size="sm" onClick={() => { app.reset(); setConfirmReset(false); }}>Erase everything</Button>
            <Button variant="ghost" size="sm" onClick={() => setConfirmReset(false)}>Keep it</Button>
          </div>
        ) : (
          <Button variant="danger" size="sm" className="mt-3" onClick={() => setConfirmReset(true)}>Reset all data</Button>
        )}
      </section>

      <p className="nums pb-4 text-center text-[11px] text-ink-faint">Device {state.deviceId.slice(0, 8)}. Data is stored locally in this browser.</p>
    </div>
  );
}
