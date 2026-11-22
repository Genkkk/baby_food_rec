"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Card, Chip, StickerBadge } from "@/components/ui";
import { SourceBadge } from "@/components/source-badge";
import { MealCard } from "@/components/today/meal-card";
import { useApp } from "@/lib/app-state";
import { RECIPES } from "@/data/recipes";
import { ALL_MEAL_SLOTS } from "@/lib/domain/agent";
import { isoDate, STAGES, stageForAge, ageInMonths } from "@/lib/domain/stages";
import { canIntroduceNewToday, nextToIntroduce } from "@/lib/domain/allergens";
import { ALLERGEN_LABELS, type DayPlan, type MealSlot, type PlanPick } from "@/lib/domain/types";
import { Baby, CalendarCheck, Sparkles, Wand2, Lock } from "lucide-react";

export default function TodayPage() {
  const app = useApp();
  const { state, hydrated, isPro } = app;
  const [loading, setLoading] = useState(false);
  const [swappingSlot, setSwappingSlot] = useState<MealSlot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [upsell, setUpsell] = useState(false);

  const profile = state.profile;
  const today = isoDate();
  const ageMonths = profile ? ageInMonths(profile.birthDate) : null;
  const stage = ageMonths !== null ? stageForAge(ageMonths) : null;
  const planFresh = state.plan?.date === today;
  const nextAllergen = profile
    ? nextToIntroduce(state.exposures, profile.allergenAvoid)
    : null;

  const callPlan = useCallback(
    async (slotFocus?: MealSlot, excludeRecipeIds?: string[]) => {
      if (!profile) return;
      setLoading(true);
      setError(null);
      setSwappingSlot(slotFocus ?? null);
      try {
        const res = await fetch("/api/plan", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-device-id": state.deviceId,
          },
          body: JSON.stringify({
            profile,
            date: today,
            history: state.history,
            exposures: state.exposures,
            pantryFoodIds: state.pantryFoodIds.length > 0 ? state.pantryFoodIds : undefined,
            slotFocus,
            excludeRecipeIds,
            pro: isPro,
          }),
        });
        if (res.status === 402) {
          setUpsell(true);
          return;
        }
        if (!res.ok) throw new Error("plan_failed");
        const data = (await res.json()) as { plan: DayPlan };
        if (slotFocus) {
          const pick = data.plan.meals[slotFocus] ?? null;
          app.swapMealInPlan(slotFocus, pick);
        } else {
          app.setPlan(data.plan);
          app.incrementUsage();
        }
      } catch {
        setError("Something went wrong building the plan. Try again in a moment.");
      } finally {
        setLoading(false);
        setSwappingSlot(null);
      }
    },
    [profile, state, today, isPro, app],
  );

  // Not onboarded → guide in
  if (hydrated && !profile) {
    return (
      <div className="mx-auto max-w-lg pt-16 text-center">
        <div className="animate-bob inline-block"><Baby className="h-14 w-14 text-sage" aria-hidden /></div>
        <h1 className="mt-5 font-display text-3xl font-semibold text-ink">
          First, tell us about your tiny human
        </h1>
        <p className="mt-3 text-ink-soft">
          One minute of setup: birthday, feeding style, allergies. Then
          tonight&apos;s dinner stops being a research project.
        </p>
        <Link href="/onboarding" className="mt-7 inline-block">
          <Button size="lg"><Wand2 className="h-5 w-5" aria-hidden /> Start setup</Button>
        </Link>
      </div>
    );
  }

  // Under 4 months — education state, no plans (WHO/AAP ~6m start)
  if (hydrated && profile && ageMonths !== null && ageMonths < 4) {
    return (
      <div className="mx-auto max-w-2xl pt-10">
        <StickerBadge>Early days</StickerBadge>
        <h1 className="mt-4 font-display text-3xl font-semibold text-ink sm:text-4xl">
          Milk is the whole menu right now — and that&apos;s perfect.
        </h1>
        <p className="mt-3 leading-relaxed text-ink-soft">
          Guidance says solids start <strong>around 6 months</strong>, when
          baby can sit with support and shows interest in your plate.
          {" "}{profile.name} is {ageMonths} months old, so we&apos;ll hold meal
          plans until closer to then. <SourceBadge source="WHO" />{" "}
          <SourceBadge source="AAP" />
        </p>
        <Card className="mt-6">
          <h2 className="font-display text-xl font-semibold text-ink">Meanwhile, get ahead</h2>
          <ul className="mt-3 space-y-2 text-sm text-ink-soft">
            <li>🌱 Browse the recipe library to see what&apos;s coming</li>
            <li>🥜 Read the 2-minute case for early peanut introduction</li>
            <li>🧊 Plan your freezer-prep day for the first month of solids</li>
          </ul>
          <Link href="/recipes" className="mt-4 inline-block">
            <Button variant="secondary" size="sm">Browse recipes</Button>
          </Link>
        </Card>
      </div>
    );
  }

  if (!hydrated || !profile) {
    return (
      <div className="flex justify-center pt-24">
        <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-sage border-t-forest" aria-label="Loading" />
      </div>
    );
  }

  const quotaGated = !isPro && app.usageLeftToday <= 0 && !planFresh;

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-clay">
            {new Date(today + "T12:00:00").toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {profile.name}&apos;s table today
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Chip tone="sage">
              <CalendarCheck className="h-3 w-3" aria-hidden />
              {ageMonths} months
            </Chip>
            {stage && <Chip tone="apricot">Stage {stage.id} · {stage.name}</Chip>}
            {profile.feedingApproach === "blw" && <Chip tone="clay">baby-led</Chip>}
            {profile.dietStyle !== "none" && <Chip tone="sky">{profile.dietStyle.replace("_", " ")}</Chip>}
          </div>
        </div>

        {planFresh ? (
          <div className="flex items-center gap-2">
            {isPro ? (
              <Button variant="secondary" onClick={() => callPlan()} disabled={loading}>
                <Sparkles className="h-4 w-4" aria-hidden />
                {loading ? "Re-planning…" : "Regenerate day"}
              </Button>
            ) : null}
            <Link href="/pricing" className="md:hidden">
              <Button variant="ghost" size="sm"><Lock className="h-4 w-4" aria-hidden /></Button>
            </Link>
          </div>
        ) : (
          <Button size="lg" onClick={() => callPlan()} disabled={loading || quotaGated}>
            {quotaGated ? (
              <>
                <Lock className="h-4 w-4" aria-hidden /> Free plan used today
              </>
            ) : (
              <>
                <Wand2 className="h-5 w-5" aria-hidden />
                {loading ? "Plating up…" : "Generate today's plan"}
              </>
            )}
          </Button>
        )}
      </div>

      {/* Allergen scheduler nudge */}
      {nextAllergen && canIntroduceNewToday(state.exposures) && (
        <Card className="border-clay/40 bg-gradient-to-r from-[#fbe4da] to-paper">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm leading-relaxed text-ink">
              <strong className="font-display text-base">
                {ALLERGEN_LABELS[nextAllergen]} is next on the introduction schedule.
              </strong>{" "}
              Plans will naturally include it — one new allergen per day, watched closely.{" "}
              <SourceBadge source="LEAP" /> <SourceBadge source="AAP" />
            </p>
            <Link href="/allergens">
              <Button variant="secondary" size="sm">Open tracker</Button>
            </Link>
          </div>
        </Card>
      )}

      {error && (
        <p role="alert" className="rounded-2xl border-2 border-berry/40 bg-berry-soft px-4 py-3 text-sm font-bold text-berry">
          {error}
        </p>
      )}

      {/* Summary strip */}
      {planFresh && state.plan && (
        <div className="rounded-2xl border-2 border-forest/20 bg-sage-soft/40 px-4 py-3">
          <p className="text-sm font-semibold text-forest">
            <Sparkles className="mr-1.5 inline h-4 w-4" aria-hidden />
            {state.plan.summary}
          </p>
        </div>
      )}

      {/* Meals */}
      {planFresh && state.plan ? (
        <div className="stagger grid gap-4 sm:grid-cols-2">
          {ALL_MEAL_SLOTS.map((slot) => {
            const pick = (state.plan?.meals[slot] ?? null) as PlanPick | null;
            const recipe = pick ? RECIPES.find((r) => r.id === pick.recipeId) ?? null : null;
            return (
              <MealCard
                key={slot}
                slot={slot}
                pick={pick}
                recipe={recipe}
                swapping={swappingSlot === slot}
                onSwap={() => {
                  const old = state.plan?.meals[slot];
                  void callPlan(slot, old ? [old.recipeId] : undefined);
                }}
                units={profile.units}
                onMarkAllergenTried={
                  pick?.introducesAllergen
                    ? () => app.introduceAllergen(pick.introducesAllergen!)
                    : undefined
                }
                allergenAlreadyLogged={
                  pick?.introducesAllergen
                    ? state.exposures.some((e) => e.group === pick.introducesAllergen)
                    : false
                }
              />
            );
          })}
        </div>
      ) : (
        <div className="rounded-3xl border-2 border-dashed border-ink/20 bg-paper/60 px-6 py-14 text-center">
          <p className="font-display text-2xl font-semibold text-ink">
            {quotaGated ? "Today’s free plan is used up" : "Empty table, full potential"}
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
            {quotaGated
              ? "Pro members generate unlimited daily plans, regenerations and swaps — and unlock the pantry-first planner."
              : "One tap and the agent screens every recipe for your baby's exact age, balances iron and variety, and weaves in the allergen schedule."}
          </p>
          {quotaGated ? (
            <Link href="/pricing" className="mt-5 inline-block">
              <Button size="lg"><Sparkles className="h-5 w-5" aria-hidden /> See Pro</Button>
            </Link>
          ) : (
            <Button size="lg" className="mt-5" onClick={() => callPlan()} disabled={loading}>
              <Wand2 className="h-5 w-5" aria-hidden />
              {loading ? "Plating up…" : "Generate today's plan"}
            </Button>
          )}
        </div>
      )}

      {/* Stage strip */}
      {stage && (
        <Card className="bg-cream-deep/40">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-widest text-ink-soft">
                Stage {stage.id} · textures
              </p>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">{stage.blurb}</p>
            </div>
            <div className="hidden gap-1.5 sm:flex">
              {STAGES.map((s) => (
                <span
                  key={s.id}
                  title={s.name + " (" + s.minAgeMonths + "–" + s.maxAgeMonths + "m)"}
                  className={
                    "h-2.5 w-10 rounded-full " +
                    (s.id < stage.id ? "bg-sage" : s.id === stage.id ? "bg-forest" : "bg-ink/10")
                  }
                />
              ))}
            </div>
          </div>
        </Card>
      )}

      {/* Upsell modal */}
      {upsell && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setUpsell(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border-2 border-ink bg-paper p-6 animate-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <StickerBadge tone="clay">Free plan used</StickerBadge>
            <h2 className="mt-3 font-display text-2xl font-semibold text-ink">
              That&apos;s today&apos;s free plan
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Come back tomorrow, or go Pro: unlimited plans &amp; swaps, the
              pantry planner, and printable weekly menus. First 7 days free.
            </p>
            <div className="mt-5 flex gap-2">
              <Link href="/pricing" className="flex-1">
                <Button className="w-full"><Sparkles className="h-4 w-4" aria-hidden /> Try Pro free</Button>
              </Link>
              <Button variant="ghost" onClick={() => setUpsell(false)}>Not now</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
