"use client";

import Link from "next/link";
import { useState } from "react";
import { Heart, RotateCcw } from "lucide-react";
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
        <h1 className="font-display text-3xl font-bold text-ink">Settings</h1>
        <p className="mt-3 text-ink-soft">No profile yet — set one up first.</p>
        <Link href="/onboarding" className="mt-6 inline-block"><Button>Start setup</Button></Link>
      </div>
    );
  }

  const current: BabyProfile = profile;
  function patch(p: Partial<BabyProfile>) {
    const merged: BabyProfile = {
      name: p.name ?? current.name,
      birthDate: p.birthDate ?? current.birthDate,
      feedingApproach: p.feedingApproach ?? current.feedingApproach,
      dietStyle: p.dietStyle ?? current.dietStyle,
      allergenAvoid: p.allergenAvoid ?? current.allergenAvoid,
      dislikedFoodIds: p.dislikedFoodIds ?? current.dislikedFoodIds,
      likedFoodIds: p.likedFoodIds ?? current.likedFoodIds,
      units: p.units ?? current.units,
    };
    app.setProfile(merged);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  const age = ageInMonths(profile.birthDate);
  const choice = (on: boolean) =>
    "rounded-full border-2 px-4 py-2 text-xs font-bold transition-[color,background-color,border-color,box-shadow,transform,opacity] " +
    (on ? "border-sage-deep bg-sage-deep text-white" : "border-line bg-card text-ink-soft hover:border-line-strong");

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink">Settings</h1>
        {saved && <span className="label rounded-full bg-sage-soft px-3 py-1 text-sage-deep">saved ✓</span>}
      </header>

      <section className="card p-5">
        <h2 className="font-display text-lg font-bold text-ink">Baby</h2>
        <div className="mt-4 space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="label w-28 text-ink-soft">Name</span>
            <input
              value={profile.name}
              maxLength={24}
              onChange={(e) => patch({ name: e.target.value })}
              className="field flex-1 py-2.5"
              aria-label="Baby name"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="label w-28 text-ink-soft">Birthday</span>
            <input
              type="date"
              value={profile.birthDate}
              max={new Date().toISOString().slice(0, 10)}
              onChange={(e) => patch({ birthDate: e.target.value })}
              className="field py-2.5 [color-scheme:light]"
              aria-label="Birth date"
            />
            <span className="label rounded-full bg-sage-soft px-3 py-1.5 text-sage-deep">{age} months</span>
          </div>
          <div>
            <p className="label mb-2 text-ink-soft">Feeding approach</p>
            <div className="flex flex-wrap gap-2">
              {(["puree", "blw", "mixed"] as FeedingApproach[]).map((a) => (
                <button key={a} type="button" aria-pressed={profile.feedingApproach === a} onClick={() => patch({ feedingApproach: a })} className={choice(profile.feedingApproach === a)}>
                  {a === "blw" ? "baby-led" : a}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="label mb-2 text-ink-soft">Diet style</p>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(DIET_STYLE_LABELS) as DietStyle[]).map((d) => (
                <button key={d} type="button" aria-pressed={profile.dietStyle === d} onClick={() => patch({ dietStyle: d })} className={choice(profile.dietStyle === d)}>
                  {DIET_STYLE_LABELS[d]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="label mb-2 text-ink-soft">Units</p>
            <div className="flex gap-2">
              {(["us", "metric"] as const).map((u) => (
                <button key={u} type="button" aria-pressed={profile.units === u} onClick={() => patch({ units: u })} className={choice(profile.units === u)}>
                  {u === "us" ? "Cups & oz" : "Grams & ml"}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="font-display text-lg font-bold text-ink">Allergies — hard-blocked everywhere</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {ALLERGEN_GROUPS.map((g) => {
            const on = profile.allergenAvoid.includes(g);
            return (
              <button
                key={g}
                type="button"
                aria-pressed={on}
                onClick={() => patch({ allergenAvoid: on ? profile.allergenAvoid.filter((x) => x !== g) : [...profile.allergenAvoid, g] })}
                className={
                  "rounded-full border-2 px-4 py-2 text-xs font-bold transition-[color,background-color,border-color,box-shadow,transform,opacity] " +
                  (on ? "border-rose bg-rose-soft text-rose" : "border-line bg-card text-ink-soft hover:border-line-strong")
                }
              >
                {ALLERGEN_LABELS[g as AllergenGroup]}
              </button>
            );
          })}
        </div>
      </section>

      <section className="card p-5">
        <h2 className="font-display text-lg font-bold text-ink">Membership</h2>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {isPro ? (
            <>
              <span className="label inline-flex items-center gap-1.5 rounded-full bg-honey px-3.5 py-1.5 text-ink">
                <Heart className="h-3.5 w-3.5 fill-current" aria-hidden /> Pro · {state.entitlement.plan}
              </span>
              <span className="text-xs text-ink-soft">
                {trialDaysLeft !== null ? trialDaysLeft + " trial day" + (trialDaysLeft === 1 ? "" : "s") + " left · " : ""}
                renews {state.entitlement.expiresAt}
              </span>
              <Button variant="ghost" size="sm" onClick={app.downgrade}>Cancel (demo)</Button>
            </>
          ) : (
            <>
              <span className="label rounded-full bg-bg-warm px-3.5 py-1.5 text-ink-soft">Free plan</span>
              <Link href="/pricing"><Button size="sm">Upgrade</Button></Link>
            </>
          )}
        </div>
      </section>

      <section className="card border-rose/40 p-5">
        <h2 className="font-display text-lg font-bold text-rose">Danger zone</h2>
        <p className="mt-1 text-xs text-ink-soft">Wipes profile, plans, allergen log and pantry from this device.</p>
        {confirmReset ? (
          <div className="mt-3 flex gap-2">
            <Button variant="danger" size="sm" onClick={() => { app.reset(); setConfirmReset(false); }}>
              Yes, erase everything
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setConfirmReset(false)}>Never mind</Button>
          </div>
        ) : (
          <Button variant="danger" size="sm" className="mt-3" onClick={() => setConfirmReset(true)}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Reset all data
          </Button>
        )}
      </section>

      <p className="pb-4 text-center text-[11px] font-semibold text-ink-faint">
        Device {state.deviceId.slice(0, 8)} · data stored locally in this browser
      </p>
    </div>
  );
}
