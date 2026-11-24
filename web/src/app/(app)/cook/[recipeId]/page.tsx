/**
 * Cook mode — /cook/[recipeId]?slot=lunch (brief §4.2). Focused and
 * hands-busy: checklist with tap-to-check, step cards with a progress bar,
 * per-step minute timers with a soft chime, the safety verdict verbatim,
 * and a sticky "All done — how did it go?" that opens the shared LogSheet.
 * Rendered as a fixed overlay so the tab bar stays out of the kitchen.
 */

"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { FoodArt, hasFoodArt } from "@/components/food-art/food-art";
import { MealArt } from "@/components/food-art/meal-art";
import { SafetyChip } from "@/components/safety/safety-chip";
import { SourceBadge, type SourceKey } from "@/components/source-badge";
import { LogSheet } from "@/components/today/log-sheet";
import { Button, Card, CardTitle, Chip, EmptyState, ProgressBar, SectionTitle } from "@/components/ui";
import { foodIndex } from "@/data/foods";
import { RECIPES } from "@/data/recipes";
import { useApp } from "@/lib/app-state";
import { checkRecipe } from "@/lib/domain/safety";
import { ageInMonths } from "@/lib/domain/stages";
import { localIsoDate } from "@/lib/domain/tracking";
import {
  SLOT_ORDER,
  TEXTURE_LABELS,
  type MealSlot,
  type RecipeIngredient,
} from "@/lib/domain/types";
import { amountFor } from "@/lib/format";

type ScreenWakeLock = { release: () => Promise<void> };
type WakeLockNavigator = Navigator & {
  wakeLock?: { request: (type: "screen") => Promise<ScreenWakeLock> };
};

/** Keep the screen on while cooking; best-effort, always safe to fail. */
function useWakeLock(): void {
  useEffect(() => {
    let lock: ScreenWakeLock | null = null;
    let cancelled = false;
    const run = async () => {
      try {
        const nav = navigator as WakeLockNavigator;
        if (typeof nav.wakeLock?.request === "function") {
          lock = await nav.wakeLock.request("screen");
        }
      } catch {
        // wake lock is a bonus — ignore
      }
      if (cancelled) {
        try {
          await lock?.release();
        } catch {
          // ignore
        }
        lock = null;
      }
    };
    void run();
    return () => {
      cancelled = true;
      try {
        void lock?.release();
      } catch {
        // ignore
      }
      lock = null;
    };
  }, []);
}

/** A soft two-tone chime via WebAudio — never throws. */
function chime(): void {
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.9);
    gain.connect(ctx.destination);
    for (const [i, freq] of [880, 1174.7].entries()) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      osc.connect(gain);
      osc.start(ctx.currentTime + i * 0.18);
      osc.stop(ctx.currentTime + i * 0.18 + 0.8);
    }
    window.setTimeout(() => void ctx.close().catch(() => undefined), 1200);
  } catch {
    // audio is a bonus — ignore
  }
}

function minutesIn(step: string): number | null {
  const m = step.match(/(\d+)\s*min/i);
  return m ? parseInt(m[1], 10) : null;
}

function mmss(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
}

const SOURCE_KEYS: SourceKey[] = ["AAP", "NHS", "FDA", "WHO", "LEAP", "USDA"];

/** Source badges named inside an engine string — rendered next to it, verbatim. */
function badgesFor(text: string) {
  const found = SOURCE_KEYS.filter((k) => new RegExp("\\b" + k + "\\b").test(text));
  return found.length > 0 ? (
    <span className="inline-flex gap-1 align-middle">
      {found.map((k) => (
        <SourceBadge key={k} source={k} />
      ))}
    </span>
  ) : null;
}

function backLinkClass(extra: string): string {
  return (
    "inline-flex h-9 items-center justify-center rounded-full font-display text-[13px] font-bold tracking-tight transition-all " +
    extra
  );
}

function CookMode() {
  const params = useParams<{ recipeId: string }>();
  const searchParams = useSearchParams();
  const app = useApp();
  useWakeLock();

  const recipeIdParam = Array.isArray(params.recipeId) ? params.recipeId[0] : params.recipeId;
  const recipe = useMemo(() => RECIPES.find((r) => r.id === recipeIdParam) ?? null, [recipeIdParam]);
  // checkRecipe wants a mutable Map — copy the readonly index once per mount.
  const foods = useMemo(() => new Map(foodIndex()), []);

  // ?slot= validated against the plan slots, ?date= against an ISO date.
  const slot = useMemo<MealSlot>(() => {
    const s = searchParams.get("slot");
    return s && (SLOT_ORDER as readonly string[]).includes(s) ? (s as MealSlot) : "lunch";
  }, [searchParams]);
  const date = useMemo(() => {
    const d = searchParams.get("date");
    return d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : localIsoDate();
  }, [searchParams]);
  const backHref = useMemo(() => {
    const b = searchParams.get("back");
    return b && b.startsWith("/") && !b.startsWith("//") ? b : "/today";
  }, [searchParams]);

  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const [currentStep, setCurrentStep] = useState(0);
  const [timerStep, setTimerStep] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [timerDone, setTimerDone] = useState(false);
  const [logOpen, setLogOpen] = useState(false);

  // Session-scoped progress: a new recipe resets the checklist and steps.
  useEffect(() => {
    setChecked(new Set());
    setCurrentStep(0);
    setTimerStep(null);
    setSecondsLeft(0);
    setTimerDone(false);
  }, [recipeIdParam]);

  useEffect(() => {
    if (timerStep === null || secondsLeft <= 0) return;
    const t = window.setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [timerStep, secondsLeft]);

  useEffect(() => {
    if (timerStep !== null && secondsLeft === 0) {
      setTimerDone(true);
      chime();
    }
  }, [secondsLeft, timerStep]);

  const verdict = useMemo(() => {
    const profile = app.state.profile;
    if (!recipe || !profile) return null;
    return checkRecipe(recipe, foods, {
      ageMonths: ageInMonths(profile.birthDate),
      profile: { allergenAvoid: profile.allergenAvoid },
      exposures: app.state.exposures,
    });
  }, [recipe, foods, app.state.profile, app.state.exposures]);

  if (!recipe) {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-cream px-4 py-10">
        <EmptyState
          art={<MealArt recipeId="" size={72} />}
          title="That recipe isn’t on the shelf"
          body="It may have been renamed or swapped out. The library still has plenty Pip can make."
          action={
            <Link href="/explore" className={backLinkClass("bg-peach px-4 text-white shadow-pop hover:bg-peach-deep")}>
              Browse recipes
            </Link>
          }
        />
      </div>
    );
  }

  const units = app.state.profile?.units ?? "us";
  const servings = recipe.servingsPerBatch ?? 1;
  const totalMin = recipe.prepMin + recipe.cookMin;
  const storageTips = (recipe.tips ?? []).filter((t) =>
    /fridge|refrigerat|freez|store|shelf|reheat|keeps? |hours?|days?/i.test(t),
  );
  const servingTips = (recipe.tips ?? []).filter((t) => !storageTips.includes(t));

  const toggleIngredient = (foodId: string) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(foodId)) next.delete(foodId);
      else next.add(foodId);
      return next;
    });
  };

  const startTimer = (stepIndex: number, mins: number) => {
    setTimerStep(stepIndex);
    setSecondsLeft(Math.max(1, mins) * 60);
    setTimerDone(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-cream">
      {/* sticky top bar */}
      <header className="flex items-center gap-3 border-b-2 border-line bg-cream/95 px-3 py-2.5 backdrop-blur">
        <Link
          href={backHref}
          aria-label="Back"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-line-strong bg-paper text-cocoa transition-colors hover:border-peach"
        >
          <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12.5 4.5 7 10l5.5 5.5" />
          </svg>
        </Link>
        <MealArt recipeId={recipe.id} size={48} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-[18px] font-bold leading-tight text-cocoa">{recipe.name}</h1>
          <p className="text-[12px] font-bold text-cocoa-soft">
            <span className="nums">{totalMin}</span> min total · makes <span className="nums">{servings}</span>{" "}
            {servings === 1 ? "serving" : "servings"}
          </p>
        </div>
        {verdict ? <SafetyChip verdict={verdict} size="sm" className="shrink-0" /> : null}
      </header>

      {/* scrollable body */}
      <div className="flex-1 overflow-y-auto px-4 pb-8 pt-2">
        <SectionTitle>You’ll need</SectionTitle>
        <Card className="px-2 py-1">
          <ul className="divide-y-2 divide-line">
            {recipe.ingredients.map((ing: RecipeIngredient) => {
              const on = checked.has(ing.foodId);
              const food = foods.get(ing.foodId);
              return (
                <li key={ing.foodId}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    aria-label={food?.name ?? ing.foodId}
                    onClick={() => toggleIngredient(ing.foodId)}
                    className="flex min-h-11 w-full items-center gap-3 px-2 py-2.5 text-left"
                  >
                    {hasFoodArt(ing.foodId) ? (
                      <FoodArt id={ing.foodId} size={32} className="shrink-0" />
                    ) : (
                      <span
                        aria-hidden
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cream-deep font-display text-[13px] font-bold text-cocoa-soft"
                      >
                        {(food?.name ?? "?").charAt(0)}
                      </span>
                    )}
                    <span className="min-w-0 flex-1 text-[15px] font-bold text-cocoa">{food?.name ?? ing.foodId}</span>
                    <span className="text-right text-[12px] font-bold leading-tight text-cocoa-soft">
                      {amountFor(ing, units)}
                    </span>
                    <span
                      aria-hidden
                      className={
                        "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 transition-transform duration-150 ease-spring " +
                        (on ? "border-mint-deep bg-mint animate-hop" : "border-line-strong bg-paper")
                      }
                    >
                      {on ? (
                        <svg viewBox="0 0 16 16" className="draw-check h-4 w-4" fill="none" stroke="#1E7F5C" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3.5 8.5 L6.5 11.5 L12.5 4.5" />
                        </svg>
                      ) : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>

        <SectionTitle action={<span className="text-[13px] font-bold text-cocoa-soft">Step <span className="nums">{currentStep + 1}</span> of <span className="nums">{recipe.steps.length}</span></span>}>
          Let’s cook
        </SectionTitle>
        <Card className="p-4">
          <ProgressBar value={recipe.steps.length ? (currentStep + 1) / recipe.steps.length : 0} label="Cooking progress" />
          <ol className="mt-4 space-y-3">
            {recipe.steps.map((step, i) => {
              const active = i === currentStep;
              const mins = minutesIn(step);
              const running = timerStep === i && secondsLeft > 0;
              const done = timerStep === i && timerDone && secondsLeft === 0;
              return (
                <li
                  key={i}
                  className={
                    "rounded-2xl border-2 p-3 transition-all " +
                    (active
                      ? "border-peach bg-paper shadow-card"
                      : i < currentStep
                        ? "border-line bg-cream-deep/40 opacity-75"
                        : "border-line bg-paper")
                  }
                >
                  <button type="button" onClick={() => setCurrentStep(i)} aria-current={active ? "step" : undefined} className="w-full text-left">
                    <span className="flex items-start gap-2.5">
                      <span
                        aria-hidden
                        className={
                          "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-display text-[13px] font-extrabold " +
                          (active ? "bg-peach text-white" : "bg-peach-soft text-peach-deep")
                        }
                      >
                        {i + 1}
                      </span>
                      <p
                        className={
                          active
                            ? "text-[17px] font-bold leading-snug text-cocoa"
                            : "text-[14px] leading-snug text-cocoa-soft"
                        }
                      >
                        {step}
                      </p>
                    </span>
                  </button>
                  {mins != null ? (
                    <div className="mt-2 flex justify-end">
                      {running ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky px-2.5 py-1 font-display text-[12px] font-extrabold text-white">
                          <span aria-hidden>⏱</span>
                          <span className="nums">{mmss(secondsLeft)}</span>
                        </span>
                      ) : done ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-mint px-2.5 py-1 font-display text-[12px] font-extrabold text-cocoa">
                          Timer done
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startTimer(i, mins)}
                          aria-label={"Start " + mins + " minute timer"}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-sky-soft px-2.5 py-1 font-display text-[12px] font-extrabold text-sky-deep transition-colors hover:bg-sky hover:text-white"
                        >
                          <span aria-hidden>⏱</span>
                          <span className="nums">{mins}</span> min
                        </button>
                      )}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
          <div className="mt-4 flex items-center justify-between gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={currentStep === 0}
              onClick={() => setCurrentStep((s) => Math.max(0, s - 1))}
            >
              Back
            </Button>
            <Button
              size="sm"
              disabled={currentStep >= recipe.steps.length - 1}
              onClick={() => setCurrentStep((s) => Math.min(recipe.steps.length - 1, s + 1))}
            >
              Next step
            </Button>
          </div>
        </Card>

        <SectionTitle>Serve it safe</SectionTitle>
        <Card className="p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Chip tone="sky">{TEXTURE_LABELS[recipe.texture]}</Chip>
            <Chip tone="paper">Stage {recipe.stage}</Chip>
            {verdict ? <SafetyChip verdict={verdict} /> : null}
          </div>

          {verdict ? (
            verdict.messages.length > 0 || verdict.warnings.length > 0 ? (
              <ul className="mt-3 space-y-1.5">
                {[...verdict.messages, ...verdict.warnings].map((m, i) => (
                  <li key={i} className="flex flex-wrap items-start gap-1.5 text-[13px] font-bold text-cocoa">
                    <span>{m}</span>
                    {badgesFor(m)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-[13px] font-bold text-mint-deep">
                Screened for your baby’s age, allergens and choking rules.
              </p>
            )
          ) : (
            <p className="mt-3 text-[13px] text-cocoa-soft">
              Add your baby’s details to see a personal safety check for this recipe.
            </p>
          )}

          {servingTips.length > 0 ? (
            <div className="mt-4">
              <p className="text-[12px] font-bold uppercase tracking-wide text-cocoa-faint">Serving tips</p>
              <ul className="mt-1.5 space-y-1.5">
                {servingTips.map((tip) => (
                  <li key={tip} className="flex items-start gap-2 text-[13px] leading-relaxed text-cocoa-soft">
                    <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-peach" />
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {storageTips.length > 0 ? (
            <div className="mt-4">
              <p className="text-[12px] font-bold uppercase tracking-wide text-cocoa-faint">Storage</p>
              <ul className="mt-1.5 space-y-1.5">
                {storageTips.map((tip) => (
                  <li key={tip} className="flex items-start gap-2 text-[13px] leading-relaxed text-cocoa-soft">
                    <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky" />
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {recipe.sourceNote ? (
            <p className="mt-4 border-t-2 border-line pt-3 text-[12px] leading-relaxed text-cocoa-faint">
              {recipe.sourceNote}
            </p>
          ) : null}
        </Card>
      </div>

      {/* sticky bottom action */}
      <div className="border-t-2 border-line bg-cream/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
        <Button full size="lg" onClick={() => setLogOpen(true)}>
          All done — how did it go?
        </Button>
      </div>

      <LogSheet
        open={logOpen}
        onClose={() => setLogOpen(false)}
        slot={slot}
        date={date}
        recipeId={recipe.id}
        presetAmount={app.logFor(date, slot)?.amount}
      />
    </div>
  );
}

export default function CookPage() {
  return (
    <Suspense fallback={<div className="fixed inset-0 z-50 bg-cream" aria-hidden />}>
      <CookMode />
    </Suspense>
  );
}
