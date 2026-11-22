"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Card, Chip } from "@/components/ui";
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
import { Crown, RotateCcw } from "lucide-react";

export default function SettingsPage() {
  const app = useApp();
  const { state, hydrated, isPro } = app;
  const profile = state.profile;
  const [confirmReset, setConfirmReset] = useState(false);
  const [saved, setSaved] = useState(false);

  if (!hydrated || !profile) {
    return (
      <div className="mx-auto max-w-lg pt-16 text-center">
        <h1 className="font-display text-3xl font-semibold text-ink">Settings</h1>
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

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Settings</h1>
        {saved && <Chip tone="sage">saved ✓</Chip>}
      </header>

      <Card>
        <h2 className="font-display text-lg font-semibold text-ink">Baby</h2>
        <div className="mt-3 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-28 text-sm font-extrabold text-ink">Name</span>
            <input
              value={profile.name}
              maxLength={24}
              onChange={(e) => patch({ name: e.target.value })}
              className="flex-1 rounded-xl border-2 border-ink/15 bg-cream px-3 py-2 text-sm font-semibold text-ink focus:border-forest outline-none"
              aria-label="Baby name"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-28 text-sm font-extrabold text-ink">Birthday</span>
            <input
              type="date"
              value={profile.birthDate}
              max={new Date().toISOString().slice(0, 10)}
              onChange={(e) => patch({ birthDate: e.target.value })}
              className="rounded-xl border-2 border-ink/15 bg-cream px-3 py-2 text-sm font-semibold text-ink focus:border-forest outline-none [color-scheme:light]"
              aria-label="Birth date"
            />
            <Chip tone="sage">{age} months</Chip>
          </div>
          <div>
            <p className="text-sm font-extrabold text-ink">Feeding approach</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(["puree", "blw", "mixed"] as FeedingApproach[]).map((a) => (
                <button
                  key={a}
                  type="button"
                  aria-pressed={profile.feedingApproach === a}
                  onClick={() => patch({ feedingApproach: a })}
                  className={
                    "rounded-full border-2 px-4 py-2 text-xs font-bold uppercase tracking-wide transition-all " +
                    (profile.feedingApproach === a
                      ? "border-forest bg-forest text-cream"
                      : "border-ink/12 bg-cream text-ink-soft hover:border-ink/35")
                  }
                >
                  {a === "blw" ? "baby-led" : a}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-sm font-extrabold text-ink">Diet style</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(Object.keys(DIET_STYLE_LABELS) as DietStyle[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={profile.dietStyle === d}
                  onClick={() => patch({ dietStyle: d })}
                  className={
                    "rounded-full border-2 px-4 py-2 text-xs font-bold transition-all " +
                    (profile.dietStyle === d
                      ? "border-forest bg-forest text-cream"
                      : "border-ink/12 bg-cream text-ink-soft hover:border-ink/35")
                  }
                >
                  {DIET_STYLE_LABELS[d]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-sm font-extrabold text-ink">Units</p>
            <div className="mt-2 flex gap-2">
              {(["us", "metric"] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  aria-pressed={profile.units === u}
                  onClick={() => patch({ units: u })}
                  className={
                    "rounded-full border-2 px-4 py-2 text-xs font-bold transition-all " +
                    (profile.units === u
                      ? "border-clay bg-[#fbe4da] text-clay-deep"
                      : "border-ink/12 bg-cream text-ink-soft hover:border-ink/35")
                  }
                >
                  {u === "us" ? "Cups & oz" : "Grams & ml"}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <h2 className="font-display text-lg font-semibold text-ink">
          Allergies — hard-blocked everywhere
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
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
                  "rounded-full border-2 px-4 py-2 text-xs font-bold transition-all " +
                  (on
                    ? "border-berry bg-berry-soft text-berry"
                    : "border-ink/12 bg-cream text-ink-soft hover:border-ink/35")
                }
              >
                {ALLERGEN_LABELS[g as AllergenGroup]}
              </button>
            );
          })}
        </div>
      </Card>

      <Card>
        <h2 className="font-display text-lg font-semibold text-ink">Membership</h2>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {isPro ? (
            <>
              <Chip tone="apricot"><Crown className="h-3 w-3" aria-hidden /> Pro · {state.entitlement.plan}</Chip>
              <span className="text-xs text-ink-soft">renews {state.entitlement.expiresAt}</span>
              <Button variant="ghost" size="sm" onClick={app.downgrade}>Cancel (demo)</Button>
            </>
          ) : (
            <>
              <Chip tone="neutral">Free plan</Chip>
              <Link href="/pricing"><Button size="sm">Upgrade</Button></Link>
            </>
          )}
        </div>
      </Card>

      <Card className="border-berry/30">
        <h2 className="font-display text-lg font-semibold text-berry">Danger zone</h2>
        <p className="mt-1 text-xs text-ink-soft">
          Wipes profile, plans, allergen log and pantry from this device.
        </p>
        {confirmReset ? (
          <div className="mt-3 flex gap-2">
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                app.reset();
                setConfirmReset(false);
              }}
            >
              Yes, erase everything
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setConfirmReset(false)}>
              Never mind
            </Button>
          </div>
        ) : (
          <Button variant="danger" size="sm" className="mt-3" onClick={() => setConfirmReset(true)}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Reset all data
          </Button>
        )}
      </Card>

      <p className="pb-4 text-center text-[10px] text-ink-soft/60">
        Device {state.deviceId.slice(0, 8)} · data stored locally in this browser
      </p>
    </div>
  );
}
