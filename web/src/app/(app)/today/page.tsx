"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { Button, Chip } from "@/components/ui";
import { SourceBadge } from "@/components/source-badge";
import { MealCard } from "@/components/today/meal-card";
import { useApp } from "@/lib/app-state";
import { RECIPES } from "@/data/recipes";
import { ALL_MEAL_SLOTS } from "@/lib/domain/agent";
import { isoDate, stageForAge, ageInMonths } from "@/lib/domain/stages";
import { canIntroduceNewToday, nextToIntroduce } from "@/lib/domain/allergens";
import { ALLERGEN_LABELS, type DayPlan, type MealSlot, type PlanPick } from "@/lib/domain/types";
import { Baby, Wand2, Lock, Sparkles } from "lucide-react";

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
  const nextAllergen = profile ? nextToIntroduce(state.exposures, profile.allergenAvoid) : null;
  const canIntroduce = canIntroduceNewToday(state.exposures);

  const callPlan = useCallback(
    async (slotFocus?: MealSlot, excludeRecipeIds?: string[]) => {
      if (!profile) return;
      setLoading(true);
      setError(null);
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
        if (res.status === 402) {
          setUpsell(true);
          return;
        }
        if (!res.ok) throw new Error("plan_failed");
        const data = (await res.json()) as { plan: DayPlan };
        if (slotFocus) {
          app.swapMealInPlan(slotFocus, data.plan.meals[slotFocus] ?? null);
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

  // Day HUD meters (computed from the live plan)
  const meters = useMemo(() => {
    const picks = (Object.values(state.plan?.meals ?? {}) as (PlanPick | null)[]).filter(Boolean) as PlanPick[];
    const ironCount = picks.filter((p) => {
      const r = RECIPES.find((x) => x.id === p.recipeId);
      return r != null && ((r.nutritionPerServing.ironMg ?? 0) >= 1.5 || r.tags.includes("iron-rich"));
    }).length;
    const intros = picks.filter((p) => p.introducesAllergen).length;
    const unique = new Set(picks.map((p) => p.recipeId)).size;
    return { ironCount, intros, unique, total: picks.length };
  }, [state.plan]);

  if (hydrated && !profile) {
    return (
      <div className="mx-auto max-w-lg pt-20 text-center">
        <span className="inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-lime/30 bg-lime/10 animate-bob">
          <Baby className="h-8 w-8 text-lime" aria-hidden />
        </span>
        <h1 className="mt-7 font-display text-4xl tracking-tight text-text-hi">
          First, brief the agent.
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-text-mid">
          One minute of setup: birthday, feeding style, allergies. Then
          tonight&apos;s dinner stops being a research project.
        </p>
        <Link href="/onboarding" className="mt-8 inline-block">
          <Button size="lg"><Wand2 className="h-4 w-4" aria-hidden /> Start setup</Button>
        </Link>
      </div>
    );
  }

  if (hydrated && profile && ageMonths !== null && ageMonths < 4) {
    return (
      <div className="mx-auto max-w-2xl pt-8">
        <p className="hud text-lime">Standby mode</p>
        <h1 className="mt-3 font-display text-4xl leading-tight tracking-tight text-text-hi sm:text-5xl">
          Milk is the whole menu right now — <em className="text-lime">and that&apos;s perfect.</em>
        </h1>
        <p className="mt-5 leading-relaxed text-text-mid">
          Guidance says solids start <span className="text-text-hi font-semibold">around 6 months</span> —
          when baby sits with support and shows interest in your plate.
          {" "}{profile.name} is {ageMonths} months old, so plans wait until
          then. <SourceBadge source="WHO" /> <SourceBadge source="AAP" />
        </p>
        <div className="panel-raised mt-8 rounded-2xl p-6">
          <p className="hud text-text-low mb-3">Meanwhile — get ahead</p>
          <ul className="space-y-2.5 text-sm text-text-mid">
            <li><span className="font-mono text-lime mr-2">01</span>Browse the library to see what&apos;s coming</li>
            <li><span className="font-mono text-lime mr-2">02</span>Read the 2-minute case for early peanut introduction</li>
            <li><span className="font-mono text-lime mr-2">03</span>Plan a freezer-prep day for month six</li>
          </ul>
          <Link href="/recipes" className="mt-5 inline-block">
            <Button variant="outline" size="sm">Open the library</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (!hydrated || !profile) {
    return (
      <div className="flex justify-center pt-24">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-lime" aria-label="Loading" />
      </div>
    );
  }

  const quotaGated = !isPro && app.usageLeftToday <= 0 && !planFresh;

  return (
    <div className="space-y-8">
      {/* Command header */}
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="hud text-text-low">
            {new Date(today + "T12:00:00").toLocaleDateString("en-US", {
              weekday: "short",
              month: "short",
              day: "numeric",
            })}
            {" · "}day brief
          </p>
          <h1 className="mt-2 font-display text-4xl tracking-tight text-text-hi sm:text-5xl">
            {profile.name}&apos;s table
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Chip tone="lime">
              <span className="font-mono">{String(ageMonths).padStart(2, "0")}</span> MO
            </Chip>
            {stage && <Chip tone="neutral">STAGE {stage.id} · {stage.name.toUpperCase()}</Chip>}
            {profile.feedingApproach === "blw" && <Chip tone="apricot">BABY-LED</Chip>}
            {profile.dietStyle !== "none" && <Chip tone="neutral">{profile.dietStyle.replace("_", " ").toUpperCase()}</Chip>}
          </div>
        </div>

        {planFresh ? (
          isPro ? (
            <Button variant="outline" onClick={() => callPlan()} disabled={loading}>
              <Sparkles className="h-4 w-4" aria-hidden />
              {loading ? "Re-planning…" : "Regenerate day"}
            </Button>
          ) : null
        ) : (
          <Button size="lg" onClick={() => callPlan()} disabled={loading || quotaGated}
            className={quotaGated ? "" : "shadow-[0_0_36px_-8px_var(--color-lime-glow)]"}>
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

      {/* Day HUD */}
      {planFresh && state.plan ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Meals planned", value: meters.total + "/4", tone: "text-text-hi" },
            { label: "Iron servings", value: meters.ironCount + "/2", tone: meters.ironCount >= 2 ? "text-mint" : "text-apricot" },
            { label: "New allergens", value: String(meters.intros), tone: meters.intros > 0 ? "text-apricot" : "text-text-hi" },
            { label: "Unique dishes", value: meters.unique + "/" + meters.total, tone: "text-text-hi" },
          ].map((m) => (
            <div key={m.label} className="panel rounded-xl px-4 py-3.5">
              <p className={"font-mono text-xl font-semibold " + m.tone}>{m.value}</p>
              <p className="hud mt-1 text-text-low">{m.label}</p>
            </div>
          ))}
        </div>
      ) : null}

      {error && (
        <p role="alert" className="rounded-xl border border-berry/40 bg-berry/10 px-4 py-3 text-sm font-semibold text-berry">
          {error}
        </p>
      )}

      {/* Allergen scheduler nudge */}
      {nextAllergen && canIntroduce && (
        <div className="panel rounded-2xl border-apricot/30 p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm leading-relaxed text-text-mid">
              <span className="font-display text-lg italic text-apricot">
                {ALLERGEN_LABELS[nextAllergen]} is next on the schedule.
              </span>{" "}
              Plans naturally include it — one new allergen per day, watched
              closely, kept in rotation after. <SourceBadge source="LEAP" />{" "}
              <SourceBadge source="AAP" />
            </p>
            <Link href="/allergens">
              <Button variant="outline" size="sm">Open tracker</Button>
            </Link>
          </div>
        </div>
      )}

      {/* Timeline or empty state */}
      {planFresh && state.plan ? (
        <div className="relative">
          <div className="rail absolute bottom-4 left-5 top-4 w-0.5 sm:left-6" aria-hidden />
          <div className="space-y-6 stagger">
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
          <p className="mt-6 px-16 text-xs text-text-low sm:px-20">
            {state.plan.summary}
          </p>
        </div>
      ) : (
        <div className="panel-raised rounded-3xl px-8 py-16 text-center">
          <p className="font-display text-3xl text-text-hi">
            {quotaGated ? "Today's free plan is spent" : "Empty table, full potential"}
          </p>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-text-mid">
            {quotaGated
              ? "Pro members run unlimited daily plans, regenerations and swaps — plus the pantry planner."
              : "One tap and the agent screens every recipe for your baby's exact month, balances iron and variety, and weaves in the allergen schedule."}
          </p>
          {quotaGated ? (
            <Link href="/pricing" className="mt-6 inline-block">
              <Button size="lg"><Sparkles className="h-4 w-4" aria-hidden /> See Pro</Button>
            </Link>
          ) : (
            <Button size="lg" className="mt-6 shadow-[0_0_36px_-8px_var(--color-lime-glow)]" onClick={() => callPlan()} disabled={loading}>
              <Wand2 className="h-5 w-5" aria-hidden />
              {loading ? "Plating up…" : "Generate today's plan"}
            </Button>
          )}
        </div>
      )}

      {/* Stage strip */}
      {stage && (
        <div className="panel rounded-2xl p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-lg">
              <p className="hud text-text-low">Stage {stage.id} · texture protocol</p>
              <p className="mt-2 text-sm leading-relaxed text-text-mid">{stage.blurb}</p>
            </div>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4].map((id) => (
                <span
                  key={id}
                  className={
                    "font-mono text-[10px] flex h-7 w-9 items-center justify-center rounded-md border " +
                    (id < stage.id
                      ? "border-lime/30 bg-lime/10 text-lime/70"
                      : id === stage.id
                        ? "border-lime/60 bg-lime/15 text-lime"
                        : "border-line text-text-low")
                  }
                >
                  S{id}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Upsell modal */}
      {upsell && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink-0/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setUpsell(false)}
        >
          <div
            className="panel-raised halo w-full max-w-md rounded-2xl p-7 animate-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="hud text-lime">Free plan used</p>
            <h2 className="mt-3 font-display text-3xl text-text-hi">That&apos;s today&apos;s free plan</h2>
            <p className="mt-3 text-sm leading-relaxed text-text-mid">
              Come back tomorrow, or go Pro: unlimited plans &amp; swaps, the
              pantry planner, printable menus. First 7 days free.
            </p>
            <div className="mt-6 flex gap-2.5">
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
