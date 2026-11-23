"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { Button, Card, Chip } from "@/components/ui";
import { SourceBadge } from "@/components/source-badge";
import { MealCard } from "@/components/today/meal-card";
import { PrintPlanButton } from "@/components/print-documents";
import { useApp } from "@/lib/app-state";
import { RECIPES } from "@/data/recipes";
import { ALL_MEAL_SLOTS } from "@/lib/domain/agent";
import { isoDate, stageForAge, ageInMonths } from "@/lib/domain/stages";
import { canIntroduceNewToday, nextToIntroduce } from "@/lib/domain/allergens";
import { ALLERGEN_LABELS, type DayPlan, type MealSlot, type PlanPick } from "@/lib/domain/types";
import { Wand2, Lock, Sparkles, Sun } from "lucide-react";

export default function TodayPage() {
  const app = useApp();
  const { state, hydrated, isPro, usageLeftToday, isRejected } = app;
  const [loading, setLoading] = useState(false);
  const [swappingSlot, setSwappingSlot] = useState<MealSlot | null>(null);
  const [swapFailedSlot, setSwapFailedSlot] = useState<MealSlot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [upsell, setUpsell] = useState(false);
  const [resetAt, setResetAt] = useState<string | null>(null);

  const profile = state.profile;
  const today = isoDate();
  const ageMonths = profile ? ageInMonths(profile.birthDate) : null;
  const stage = ageMonths !== null ? stageForAge(ageMonths) : null;
  const planFresh = state.plan?.date === today;
  const nextAllergen = profile ? nextToIntroduce(state.exposures, profile.allergenAvoid) : null;
  const canIntroduce = canIntroduceNewToday(state.exposures);

  const callPlan = useCallback(
    async (slotFocus?: MealSlot, excludeRecipeIds?: string[]) => {
      if (!profile) return;
      setLoading(true);
      setError(null);
      setSwapFailedSlot(null);
      setSwappingSlot(slotFocus ?? null);
      try {
        const res = await fetch("/api/plan", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-device-id": state.deviceId },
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
        if (res.status === 429 || res.status === 402) {
          const data = (await res.json().catch(() => null)) as { resetAt?: string } | null;
          setResetAt(data?.resetAt ?? null);
          setUpsell(true);
          return;
        }
        if (!res.ok) throw new Error("plan_failed");
        const data = (await res.json()) as { plan: DayPlan };
        if (slotFocus) {
          const pick = data.plan.meals[slotFocus] ?? null;
          if (pick) {
            app.swapMealInPlan(slotFocus, pick);
          } else {
            // US-10: honest "no safe swap" — keep the original pick intact.
            setSwapFailedSlot(slotFocus);
          }
        } else {
          app.setPlan(data.plan);
          app.incrementUsage();
        }
      } catch {
        setError("We couldn't reach the planner — check your connection and try again. Your saved plan is safe.");
      } finally {
        setLoading(false);
        setSwappingSlot(null);
      }
    },
    [profile, state, today, isPro, app],
  );

  const meters = useMemo(() => {
    const picks = (Object.values(state.plan?.meals ?? {}) as (PlanPick | null)[]).filter(Boolean) as PlanPick[];
    const ironCount = picks.filter((p) => {
      const r = RECIPES.find((x) => x.id === p.recipeId);
      return r != null && ((r.nutritionPerServing.ironMg ?? 0) >= 1.5 || r.tags.includes("iron-rich"));
    }).length;
    const intros = picks.filter((p) => p.introducesAllergen).length;
    return { ironCount, intros, total: picks.length };
  }, [state.plan]);

  if (hydrated && !profile) {
    return (
      <div className="mx-auto max-w-lg pt-16 text-center">
        <div className="inline-block animate-float">
          <span className="text-6xl">🍼</span>
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold text-ink">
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

  if (hydrated && profile && ageMonths !== null && ageMonths < 4) {
    return (
      <div className="mx-auto max-w-2xl pt-8">
        <div className="mb-4"><span className="text-5xl">🌱</span></div>
        <h1 className="font-display text-3xl font-bold leading-tight text-ink sm:text-4xl">
          Milk is the whole menu right now — <span className="marker">and that&apos;s perfect.</span>
        </h1>
        <p className="mt-4 leading-relaxed text-ink-soft">
          Guidance says solids start <strong className="text-ink">around 6 months</strong>,
          when baby can sit with support and shows interest in your plate.
          {" "}{profile.name} is {ageMonths} months old, so we&apos;ll hold meal plans
          until closer to then. <SourceBadge source="WHO" /> <SourceBadge source="AAP" />
        </p>
        <Card className="mt-6">
          <h2 className="font-display text-lg font-bold text-ink">Meanwhile, get ahead</h2>
          <ul className="mt-3 space-y-2 text-sm text-ink-soft">
            <li>🌿 Browse the recipe library to see what&apos;s coming</li>
            <li>🥜 Read the 2-minute case for early peanut introduction</li>
            <li>🧊 Plan a freezer-prep day for month six</li>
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
        <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-sage-soft border-t-sage-deep" aria-label="Loading" />
      </div>
    );
  }

  const quotaGated = !isPro && usageLeftToday <= 0 && !planFresh;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label text-peach-deep flex items-center gap-1.5">
            <Sun className="h-3.5 w-3.5" aria-hidden />
            {new Date(today + "T12:00:00").toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {profile.name}&apos;s table today
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Chip tone="sage">{ageMonths} months</Chip>
            {stage && <Chip tone="honey">Stage {stage.id} · {stage.name}</Chip>}
            {profile.feedingApproach === "blw" && <Chip tone="peach">baby-led</Chip>}
            {profile.dietStyle !== "none" && <Chip tone="sky">{profile.dietStyle.replace("_", " ")}</Chip>}
            {/* US-35: always-visible quota */}
            {!isPro && (
              <Chip tone={usageLeftToday > 0 ? "neutral" : "peach"}>
                {usageLeftToday > 0
                  ? usageLeftToday + " of 1 free plan left today"
                  : "Free plan used · resets at midnight UTC"}
              </Chip>
            )}
          </div>
        </div>

        {planFresh ? (
          <div className="flex flex-wrap items-center gap-2">
            {isPro && (
              <Button variant="secondary" onClick={() => callPlan()} disabled={loading}>
                <Sparkles className="h-4 w-4" aria-hidden />
                {loading ? "Re-planning…" : "Regenerate day"}
              </Button>
            )}
            <PrintPlanButton />
          </div>
        ) : (
          <Button size="lg" onClick={() => callPlan()} disabled={loading || quotaGated}>
            {quotaGated ? (
              <><Lock className="h-4 w-4" aria-hidden /> Free plan used today</>
            ) : (
              <>
                <Wand2 className="h-5 w-5" aria-hidden />
                {loading ? "Plating up…" : "Generate today's plan"}
              </>
            )}
          </Button>
        )}
      </div>

      {nextAllergen && canIntroduce && (
        <Card className="border-peach/50 bg-peach-soft/50">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm leading-relaxed text-ink">
              <strong className="font-display text-base">
                {ALLERGEN_LABELS[nextAllergen]} is next on the introduction schedule.
              </strong>{" "}
              Plans will naturally include it — one new allergen a day, watched
              closely, then kept in rotation. <SourceBadge source="LEAP" />{" "}
              <SourceBadge source="AAP" />
            </p>
            <Link href="/allergens">
              <Button variant="secondary" size="sm">Open tracker</Button>
            </Link>
          </div>
        </Card>
      )}

      {error && (
        <p role="alert" className="rounded-2xl border-2 border-rose/40 bg-rose-soft px-4 py-3 text-sm font-bold text-rose">
          {error}
        </p>
      )}

      {planFresh && state.plan && (
        <div className="rounded-2xl border-[1.5px] border-sage/40 bg-sage-soft/50 px-4 py-3">
          <p className="text-sm font-semibold text-sage-deep">
            <Sparkles className="mr-1.5 inline h-4 w-4" aria-hidden />
            {state.plan.summary}
          </p>
          <div className="mt-2 flex flex-wrap gap-2 text-xs font-bold text-ink-soft">
            <span className="rounded-full bg-card px-2.5 py-1">{meters.total} meals</span>
            <span className="rounded-full bg-card px-2.5 py-1">🔥 {meters.ironCount} iron-rich</span>
            {meters.intros > 0 && <span className="rounded-full bg-card px-2.5 py-1">✨ {meters.intros} new taste</span>}
          </div>
        </div>
      )}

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
                swapFailed={swapFailedSlot === slot}
                emptyReason={state.plan?.slotNotes?.[slot] ?? null}
                onSwap={() => {
                  const old = state.plan?.meals[slot];
                  void callPlan(slot, old ? [old.recipeId] : undefined);
                }}
                onReject={() => app.rejectMeal(slot)}
                onUndoReject={() => app.undoReject(slot)}
                rejected={isRejected(slot)}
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
        <div className="card px-6 py-14 text-center">
          <p className="font-display text-2xl font-bold text-ink">
            {quotaGated ? "Today's free plan is used up" : "Empty table, full potential"}
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
            {quotaGated
              ? "Pro members generate unlimited daily plans, regenerations and swaps — and unlock the pantry planner."
              : "One tap and TinyTable screens every recipe for your baby's exact age, balances iron and variety, and weaves in the allergen schedule."}
          </p>
          {quotaGated ? (
            <Link href="/pricing" className="mt-5 inline-block">
              <Button size="lg"><Sparkles className="h-4 w-4" aria-hidden /> See Pro</Button>
            </Link>
          ) : (
            <Button size="lg" className="mt-5" onClick={() => callPlan()} disabled={loading}>
              <Wand2 className="h-5 w-5" aria-hidden />
              {loading ? "Plating up…" : "Generate today's plan"}
            </Button>
          )}
        </div>
      )}

      {stage && (
        <Card className="bg-card-soft">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-lg">
              <p className="label text-ink-soft">Stage {stage.id} · textures</p>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{stage.blurb}</p>
            </div>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4].map((id) => (
                <span
                  key={id}
                  className={
                    "label flex h-8 w-10 items-center justify-center rounded-full border " +
                    (id < stage.id
                      ? "border-sage/40 bg-sage-soft text-sage-deep"
                      : id === stage.id
                        ? "border-sage-deep bg-sage-deep text-white"
                        : "border-line text-ink-faint")
                  }
                >
                  {id}
                </span>
              ))}
            </div>
          </div>
        </Card>
      )}

      {upsell && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="upsell-title"
          onClick={() => setUpsell(false)}
        >
          <div className="card animate-pop w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            <span className="text-3xl">💛</span>
            <h2 id="upsell-title" className="mt-3 font-display text-2xl font-bold text-ink">That&apos;s today&apos;s free plan</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Your plan for today stays right here. Come back
              {resetAt ? " after " + new Date(resetAt).toLocaleTimeString("en-US", { hour: "numeric", timeZone: "UTC", timeZoneName: "short" }) : " tomorrow"}
              , or go Pro for unlimited plans &amp; swaps, the pantry planner, and printable menus. First 7 days free.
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
