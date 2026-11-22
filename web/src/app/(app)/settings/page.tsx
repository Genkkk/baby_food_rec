"use client";

import Link from "next/link";
import { useState } from "react";
import { Crown, RotateCcw } from "lucide-react";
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
  const { state, hydrated, isPro } = app;
  const profile = state.profile;
  const [confirmReset, setConfirmReset] = useState(false);
  const [saved, setSaved] = useState(false);

  if (!hydrated || !profile) {
    return (
      <div className="mx-auto max-w-lg pt-20 text-center">
        <p className="hud text-text-low">system</p>
        <h1 className="mt-3 font-display text-4xl text-text-hi">Settings</h1>
        <p className="mt-4 text-sm text-text-mid">No profile yet — set one up first.</p>
        <Link href="/onboarding" className="mt-8 inline-block"><Button>Start setup</Button></Link>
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

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <p className="hud text-text-low">system · local device</p>
          <h1 className="mt-2 font-display text-4xl tracking-tight text-text-hi">Settings</h1>
        </div>
        {saved && <span className="hud rounded-md border border-mint/40 bg-mint/10 px-3 py-1.5 text-mint">SAVED</span>}
      </header>

      <section className="panel-raised rounded-2xl p-6">
        <p className="hud text-text-low mb-5">Subject</p>
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="hud w-24 text-text-low">Name</span>
            <input
              value={profile.name}
              maxLength={24}
              onChange={(e) => patch({ name: e.target.value })}
              className="flex-1 rounded-xl border border-line bg-ink-1 px-4 py-2.5 text-sm font-medium text-text-hi focus:border-lime/50 outline-none transition-colors"
              aria-label="Baby name"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="hud w-24 text-text-low">Birthday</span>
            <input
              type="date"
              value={profile.birthDate}
              max={new Date().toISOString().slice(0, 10)}
              onChange={(e) => patch({ birthDate: e.target.value })}
              className="rounded-xl border border-line bg-ink-1 px-4 py-2.5 text-sm font-medium text-text-hi focus:border-lime/50 outline-none [color-scheme:dark] transition-colors"
              aria-label="Birth date"
            />
            <span className="hud rounded-md border border-lime/30 bg-lime/10 px-2.5 py-1 text-lime">
              {String(age).padStart(2, "0")} MO
            </span>
          </div>
          <div>
            <p className="hud text-text-low mb-2.5">Feeding approach</p>
            <div className="flex flex-wrap gap-2">
              {(["puree", "blw", "mixed"] as FeedingApproach[]).map((a) => (
                <button
                  key={a}
                  type="button"
                  aria-pressed={profile.feedingApproach === a}
                  onClick={() => patch({ feedingApproach: a })}
                  className={
                    "rounded-lg border px-4 py-2.5 text-xs font-semibold uppercase tracking-wide transition-all " +
                    (profile.feedingApproach === a
                      ? "border-lime/60 bg-lime/10 text-lime"
                      : "border-line bg-white/[0.02] text-text-mid hover:border-line-strong")
                  }
                >
                  {a === "blw" ? "baby-led" : a}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="hud text-text-low mb-2.5">Diet style</p>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(DIET_STYLE_LABELS) as DietStyle[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={profile.dietStyle === d}
                  onClick={() => patch({ dietStyle: d })}
                  className={
                    "rounded-lg border px-4 py-2.5 text-xs font-semibold transition-all " +
                    (profile.dietStyle === d
                      ? "border-lime/60 bg-lime/10 text-lime"
                      : "border-line bg-white/[0.02] text-text-mid hover:border-line-strong")
                  }
                >
                  {DIET_STYLE_LABELS[d]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="hud text-text-low mb-2.5">Units</p>
            <div className="flex gap-2">
              {(["us", "metric"] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  aria-pressed={profile.units === u}
                  onClick={() => patch({ units: u })}
                  className={
                    "rounded-lg border px-4 py-2.5 font-mono text-xs font-medium tracking-wide transition-all " +
                    (profile.units === u
                      ? "border-apricot/60 bg-apricot/10 text-apricot"
                      : "border-line bg-white/[0.02] text-text-mid hover:border-line-strong")
                  }
                >
                  {u === "us" ? "CUPS & OZ" : "GRAMS & ML"}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="panel-raised rounded-2xl p-6">
        <p className="hud text-berry mb-2">Hard blocks — allergies</p>
        <p className="mb-4 text-xs text-text-low">
          Selected groups are excluded everywhere, permanently, until you change this.
        </p>
        <div className="flex flex-wrap gap-2">
          {ALLERGEN_GROUPS.map((g) => {
            const on = profile.allergenAvoid.includes(g);
            return (
              <button
                key={g}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  patch({
                    allergenAvoid: on
                      ? profile.allergenAvoid.filter((x) => x !== g)
                      : [...profile.allergenAvoid, g],
                  })
                }
                className={
                  "rounded-lg border px-4 py-2.5 text-xs font-semibold transition-all " +
                  (on
                    ? "border-berry/60 bg-berry/10 text-berry"
                    : "border-line bg-white/[0.02] text-text-mid hover:border-line-strong")
                }
              >
                {ALLERGEN_LABELS[g as AllergenGroup]}
              </button>
            );
          })}
        </div>
      </section>

      <section className="panel-raised rounded-2xl p-6">
        <p className="hud text-text-low mb-4">Membership</p>
        <div className="flex flex-wrap items-center gap-4">
          {isPro ? (
            <>
              <span className="hud inline-flex items-center gap-2 rounded-lg border border-apricot/40 bg-apricot/10 px-3.5 py-2 text-apricot">
                <Crown className="h-3.5 w-3.5" aria-hidden /> PRO · {state.entitlement.plan}
              </span>
              <span className="hud text-text-low">RENEWS {state.entitlement.expiresAt}</span>
              <Button variant="danger" size="sm" onClick={app.downgrade}>Cancel (demo)</Button>
            </>
          ) : (
            <>
              <span className="hud rounded-lg border border-line px-3.5 py-2 text-text-mid">TIER 0 · FREE</span>
              <Link href="/pricing"><Button size="sm">Upgrade</Button></Link>
            </>
          )}
        </div>
      </section>

      <section className="panel rounded-2xl border-berry/25 p-6">
        <p className="hud text-berry mb-2">Danger zone</p>
        <p className="text-xs text-text-low">
          Wipes profile, plans, allergen log and pantry from this device —
          instantly, unrecoverably.
        </p>
        {confirmReset ? (
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Button variant="danger" size="sm" onClick={() => { app.reset(); setConfirmReset(false); }}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Yes, erase everything
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setConfirmReset(false)}>Never mind</Button>
          </div>
        ) : (
          <Button variant="danger" size="sm" className="mt-4" onClick={() => setConfirmReset(true)}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Reset all data
          </Button>
        )}
      </section>

      <p className="pb-4 text-center font-mono text-[10px] tracking-widest text-text-low/60">
        DEVICE {state.deviceId.slice(0, 8).toUpperCase()} · DATA STORED LOCALLY IN THIS BROWSER
      </p>
    </div>
  );
}
