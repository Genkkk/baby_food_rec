"use client"; import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { Button, Card, Chip } from "@/components/ui";
import { SourceBadge } from "@/components/source-badge";
import { MealCard } from "@/components/today/meal-card";
import { PrintPlanButton } from "@/components/print-documents";
import { AdjustBar } from "@/components/today/adjust-bar";
import { useApp } from "@/lib/app-state";
import { RECIPES } from "@/data/recipes";
import { ALL_MEAL_SLOTS } from "@/lib/domain/agent";
import { isoDate, stageForAge, ageInMonths } from "@/lib/domain/stages";
import { canIntroduceNewToday, nextToIntroduce } from "@/lib/domain/allergens";
import { ALLERGEN_LABELS, type DayPlan, type MealSlot, type PlanPick } from "@/lib/domain/types";
import { Wand2, Lock, Sparkles, Sun } from "lucide-react"; export default function TodayPage() { const app = useApp(); const { state, hydrated, isPro, usageLeftToday, isRejected } = app; const [loading, setLoading] = useState(false); const [swappingSlot, setSwappingSlot] = useState<MealSlot | null>(null); const [swapFailedSlot, setSwapFailedSlot] = useState<MealSlot | null>(null); const [error, setError] = useState<string | null>(null); const [upsell, setUpsell] = useState(false); const [resetAt, setResetAt] = useState<string | null>(null); const profile = state.profile; const today = isoDate(); const ageMonths = profile ? ageInMonths(profile.birthDate) : null; const stage = ageMonths !== null ? stageForAge(ageMonths) : null; const planFresh = state.plan?.date === today; const nextAllergen = profile ? nextToIntroduce(state.exposures, profile.allergenAvoid) : null; const canIntroduce = canIntroduceNewToday(state.exposures); const callPlan = useCallback( async (slotFocus?: MealSlot, excludeRecipeIds?: string[]) => { if (!profile) return; setLoading(true); setError(null); setSwapFailedSlot(null); setSwappingSlot(slotFocus ?? null); try { const res = await fetch("/api/plan", { method: "POST", headers: { "Content-Type": "application/json", "x-device-id": state.deviceId }, body: JSON.stringify({ profile, date: today, history: state.history, exposures: state.exposures, pantryFoodIds: state.pantryFoodIds.length > 0 ? state.pantryFoodIds : undefined, slotFocus, excludeRecipeIds, pro: isPro,
          }),
        }); if (res.status === 429 || res.status === 402) { const data = (await res.json().catch(() => null)) as { resetAt?: string } | null; setResetAt(data?.resetAt ?? null); setUpsell(true); return;
        } if (!res.ok) throw new Error("plan_failed"); const data = (await res.json()) as { plan: DayPlan }; if (slotFocus) { const pick = data.plan.meals[slotFocus] ?? null; if (pick) { app.swapMealInPlan(slotFocus, pick);
          } else {
            // US-10: honest "no safe swap", keep the original pick intact. setSwapFailedSlot(slotFocus);
          }
        } else { app.setPlan(data.plan); app.incrementUsage();
        }
      } catch { setError("We couldn't reach the planner, check your connection and try again. Your saved plan is safe.");
      } finally { setLoading(false); setSwappingSlot(null);
      }
    },
    [profile, state, today, isPro, app],
  ); const meters = useMemo(() => { const picks = (Object.values(state.plan?.meals ?? {}) as (PlanPick | null)[]).filter(Boolean) as PlanPick[]; const ironCount = picks.filter((p) => { const r = RECIPES.find((x) => x.id === p.recipeId); return r != null && ((r.nutritionPerServing.ironMg ?? 0) >= 1.5 || r.tags.includes("iron-rich"));
    }).length; const intros = picks.filter((p) => p.introducesAllergen).length; return { ironCount, intros, total: picks.length };
  }, [state.plan]); if (hydrated && !profile) { return (
      <div className="mx-auto max-w-lg pt-16 text-center">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink"> Tell us about your baby to see today&apos;s plan </h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-soft"> Birthday, feeding style, allergies. About a minute, stored on this device. </p>
        <Link href="/onboarding" className="mt-6 inline-block">
          <Button size="lg">Start setup <Wand2 className="h-4 w-4" aria-hidden /></Button> </Link> </div>
    );
  } if (hydrated && profile && ageMonths !== null && ageMonths < 4) { return (
      <div className="mx-auto max-w-2xl pt-8">
        <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl"> Milk is the whole menu right now, and that is how it should be. </h1>
        <p className="mt-4 leading-relaxed text-ink-soft"> Solids start <span className="font-semibold text-ink">around 6 months</span>, when baby sits with support and shows interest in your plate. {profile.name} is {ageMonths} months old, so plans wait until then.
          {" "}<SourceBadge source="WHO" /> <SourceBadge source="AAP" /> </p>
        <Card className="mt-6">
          <h2 className="font-semibold text-ink">In the meantime</h2>
          <ul className="mt-2.5 space-y-1.5 text-sm text-ink-soft">
            <li>Browse the recipe library to see what is coming</li>
            <li>Read why peanut is introduced early</li>
            <li>Plan a freezer-prep day for month six</li> </ul>
          <Link href="/recipes" className="mt-4 inline-block"><Button variant="secondary" size="sm">Browse recipes</Button></Link> </Card> </div>
    );
  } if (!hydrated || !profile) { return (
      <div className="flex justify-center pt-24">
        <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-clay-soft border-t-sage-deep" aria-label="Loading" /> </div>
    );
  } const quotaGated = !isPro && usageLeftToday <= 0 && !planFresh; return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-1.5 text-[13px] text-ink-soft">
            <Sun className="h-3.5 w-3.5" aria-hidden />
            {new Date(today + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })} </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {profile.name}&apos;s meals today </h1>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Chip tone="sage">{ageMonths} months</Chip>
            {stage && <Chip tone="neutral">Stage {stage.id}, {stage.name}</Chip>}
            {profile.feedingApproach === "blw" && <Chip tone="amber">baby-led</Chip>}
            {profile.dietStyle !== "none" && <Chip tone="sky">{profile.dietStyle.replace("_", " ")}</Chip>}
            {!isPro && (
              <Chip tone={usageLeftToday > 0 ? "neutral" : "amber"}>
                {usageLeftToday > 0 ? usageLeftToday + " free plan left today" : "Free plan used, resets at midnight UTC"} </Chip>
            )} </div> </div>

        {planFresh ? (
          <div className="flex flex-wrap items-center gap-2">
            {isPro && (
              <Button variant="secondary" onClick={() => callPlan()} disabled={loading}>
                <Sparkles className="h-4 w-4" aria-hidden />
                {loading ? "Re-planning…" : "Regenerate day"} </Button>
            )}
            <PrintPlanButton /> </div>
        ) : (
          <Button size="lg" onClick={() => callPlan()} disabled={loading || quotaGated}>
            {quotaGated ? (
              <><Lock className="h-4 w-4" aria-hidden /> Free plan used today</>
            ) : (
              <>
                <Wand2 className="h-5 w-5" aria-hidden />
                {loading ? "Plating up…" : "Generate today's plan"} </>
            )} </Button>
        )} </div>

      {nextAllergen && canIntroduce && (
        <Card className="border-amber/40 bg-amber-soft/40">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm leading-relaxed text-ink">
              <strong className="font-semibold">
                {ALLERGEN_LABELS[nextAllergen]} is next on the introduction schedule. </strong>{" "} Plans will naturally include it, one new allergen a day, watched closely, then kept in rotation. <SourceBadge source="LEAP" />{" "}
              <SourceBadge source="AAP" /> </p>
            <Link href="/allergens">
              <Button variant="secondary" size="sm">Open tracker</Button> </Link> </div> </Card>
      )}

      {error && (
        <p role="alert" className="rounded-xl border-2 border-berry/40 bg-berry-soft px-4 py-3 text-sm font-semibold text-berry">
          {error} </p>
      )}

      {planFresh && state.plan && (
        <div className="rounded-xl border border-line bg-card px-4 py-3">
          <p className="text-sm font-medium text-ink">{state.plan.summary}</p>
          <div className="nums mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft">
            <span>{meters.total} meals</span>
            <span>{meters.ironCount} iron-rich</span>
            {meters.intros > 0 && <span className="text-amber-deep">{meters.intros} first taste</span>} </div> </div>
      )}

      {/* Conversational adjustment: the parent types, the model parses intent, the engine picks. */}
      {planFresh && state.plan ? <AdjustBar /> : null}

      {planFresh && state.plan ? (
        <div className="stagger grid gap-4 sm:grid-cols-2">
          {ALL_MEAL_SLOTS.map((slot) => { const pick = (state.plan?.meals[slot] ?? null) as PlanPick | null; const recipe = pick ? RECIPES.find((r) => r.id === pick.recipeId) ?? null : null; return (
              <MealCard key={slot} slot={slot} pick={pick} recipe={recipe} swapping={swappingSlot === slot} swapFailed={swapFailedSlot === slot} emptyReason={state.plan?.slotNotes?.[slot] ?? null} onSwap={() => { const old = state.plan?.meals[slot]; void callPlan(slot, old ? [old.recipeId] : undefined);
                }} onReject={() => app.rejectMeal(slot)} onUndoReject={() => app.undoReject(slot)} rejected={isRejected(slot)} units={profile.units} onMarkAllergenTried={ pick?.introducesAllergen
                    ? () => app.introduceAllergen(pick.introducesAllergen!)
                    : undefined
                } allergenAlreadyLogged={ pick?.introducesAllergen
                    ? state.exposures.some((e) => e.group === pick.introducesAllergen)
                    : false
                }
              />
            );
          })} </div>
      ) : (
        <div className="card px-6 py-14 text-center">
          <p className="font-display text-2xl font-semibold tracking-tight text-ink">
            {quotaGated ? "Today's free plan is used" : "No plan yet for today"} </p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
            {quotaGated
              ? "Pro members generate unlimited daily plans, regenerations and swaps, and unlock the pantry planner."
              : "One tap and TinyTable screens every recipe for your baby's exact age, balances iron and variety, and weaves in the allergen schedule."} </p>
          {quotaGated ? (
            <Link href="/pricing" className="mt-5 inline-block">
              <Button size="lg"><Sparkles className="h-4 w-4" aria-hidden /> See Pro</Button> </Link>
          ) : (
            <Button size="lg" className="mt-5" onClick={() => callPlan()} disabled={loading}>
              <Wand2 className="h-5 w-5" aria-hidden />
              {loading ? "Plating up…" : "Generate today's plan"} </Button>
          )} </div>
      )}

      {stage && (
        <Card className="bg-card-soft">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-lg">
              <p className="text-xs font-medium text-ink-faint">Stage {stage.id}, textures</p>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{stage.blurb}</p> </div>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4].map((id) => (
                <span key={id} className={
                    "nums flex h-7 w-9 items-center justify-center rounded-lg border " +
                    (id < stage.id ? "border-clay/30 bg-clay-soft text-clay" : id === stage.id ? "border-clay bg-clay text-white" : "border-line text-ink-faint")
                  }
                >
                  {id} </span>
              ))} </div> </div> </Card>
      )}

      {upsell && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="upsell-title" onClick={() => setUpsell(false)}
        >
          <div className="card animate-pop w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            <h2 id="upsell-title" className="font-display text-2xl font-semibold tracking-tight text-ink">That&apos;s today&apos;s free plan</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft"> Your plan for today stays right here. Come back
              {resetAt ? " after " + new Date(resetAt).toLocaleTimeString("en-US", { hour: "numeric", timeZone: "UTC", timeZoneName: "short" }) : " tomorrow"}
              , or go Pro for unlimited plans &amp; swaps, the pantry planner, and printable menus. First 7 days free. </p>
            <div className="mt-5 flex gap-2">
              <Link href="/pricing" className="flex-1">
                <Button className="w-full"><Sparkles className="h-4 w-4" aria-hidden /> Try Pro free</Button> </Link>
              <Button variant="ghost" onClick={() => setUpsell(false)}>Not now</Button> </div> </div> </div>
      )} </div>
  );
}
