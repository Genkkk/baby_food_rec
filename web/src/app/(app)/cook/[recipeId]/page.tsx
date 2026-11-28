/**
 * Cook mode — /cook/[recipeId]?slot=lunch (brief §4.2, v4 spec §6).
 * The "stove" room: a warm dark theme in three phases (Prep checklist,
 * Cook one step per view with huge "02 / 05" numerals and ring timers,
 * Serve with the safety verdict verbatim), ending in "All done — how did
 * it go?" which opens the shared LogSheet.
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
import { ChevronLeft, ChevronRight, Timer, X } from "lucide-react";
import { Button, ButtonLink, Chip, EmptyState, Plate, Ring } from "@/components/ui";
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

type Phase = "prep" | "cook" | "serve";
const PHASES: { id: Phase; label: string }[] = [
  { id: "prep", label: "Prep" },
  { id: "cook", label: "Cook" },
  { id: "serve", label: "Serve" },
];

const two = (n: number) => String(n).padStart(2, "0");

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

  const [phase, setPhase] = useState<Phase>("prep");
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const [currentStep, setCurrentStep] = useState(0);
  const [timerStep, setTimerStep] = useState<number | null>(null);
  const [timerTotal, setTimerTotal] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [timerDone, setTimerDone] = useState(false);
  const [logOpen, setLogOpen] = useState(false);

  // Session-scoped progress: a new recipe resets the checklist and steps.
  useEffect(() => {
    setPhase("prep");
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

  const stepCount = recipe?.steps.length ?? 0;
  // Arrow keys walk the steps (hands-busy: a knuckle on a keyboard works too).
  useEffect(() => {
    if (phase !== "cook" || logOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === "ArrowRight") setCurrentStep((s) => Math.min(stepCount - 1, s + 1));
      if (e.key === "ArrowLeft") setCurrentStep((s) => Math.max(0, s - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, logOpen, stepCount]);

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
      <div className="fixed inset-0 z-50 overflow-y-auto bg-cream px-5 py-10">
        <EmptyState
          art={<MealArt recipeId="" size={72} />}
          title="That recipe isn’t on the shelf"
          body="It may have been renamed or swapped out. The library still has plenty Pip can make."
          action={<ButtonLink href="/explore">Browse recipes</ButtonLink>}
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
  const readyCount = recipe.ingredients.filter((i) => checked.has(i.foodId)).length;
  const lastStep = currentStep >= recipe.steps.length - 1;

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
    setTimerTotal(Math.max(1, mins) * 60);
    setSecondsLeft(Math.max(1, mins) * 60);
    setTimerDone(false);
  };

  const step = recipe.steps[currentStep] ?? "";
  const stepMins = minutesIn(step);
  const timerHere = timerStep === currentStep;
  const running = timerHere && secondsLeft > 0;
  const doneHere = timerHere && timerDone && secondsLeft === 0;
  const elsewhereRunning = timerStep !== null && !timerHere && secondsLeft > 0;

  return (
    <div
      className="theme-ink fixed inset-0 z-50 flex flex-col"
      // warm glow from the "hob"
      style={{ backgroundImage: "radial-gradient(120% 45% at 50% 110%, rgba(204,75,30,0.32), transparent 70%)" }}
    >

      {/* top bar */}
      <header className="relative flex items-center gap-3 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <Link
          href={backHref}
          aria-label="Back"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink-2 text-cream transition-colors hover:bg-cream/15"
        >
          <X className="h-5 w-5" aria-hidden />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-[17px] font-bold leading-tight text-cream">{recipe.name}</h1>
          <p className="nums text-[12px] font-semibold text-cream/70">
            {totalMin} min total · makes {servings} {servings === 1 ? "serving" : "servings"}
          </p>
        </div>
        {elsewhereRunning ? (
          <button
            type="button"
            onClick={() => {
              setPhase("cook");
              setCurrentStep(timerStep ?? 0);
            }}
            aria-label={"Timer running on step " + ((timerStep ?? 0) + 1)}
            className="nums inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-butter px-3 font-display text-[14px] font-extrabold text-ink"
          >
            <Timer className="h-4 w-4" aria-hidden />
            {mmss(secondsLeft)}
          </button>
        ) : verdict ? (
          <SafetyChip verdict={verdict} size="sm" className="shrink-0" />
        ) : null}
      </header>

      {/* phase switch */}
      <nav aria-label="Cook mode sections" className="relative px-4 pt-1">
        <div className="grid grid-cols-3 gap-1 rounded-full bg-ink-2 p-1">
          {PHASES.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-current={phase === p.id ? "step" : undefined}
              onClick={() => setPhase(p.id)}
              className={
                "min-h-11 rounded-full text-[14px] font-bold transition-colors duration-200 " +
                (phase === p.id ? "bg-cream text-ink" : "text-cream/75 hover:text-cream")
              }
            >
              {p.label}
              {p.id === "prep" ? (
                <span className="nums ml-1 opacity-70">
                  {readyCount}/{recipe.ingredients.length}
                </span>
              ) : null}
            </button>
          ))}
        </div>
      </nav>

      {/* body */}
      <div className="relative flex-1 overflow-y-auto px-5 pb-6 pt-6">
        {phase === "prep" ? (
          <section aria-labelledby="prep-title" key="prep" className="animate-rise">
            <p className="kicker text-butter">Before the hob goes on</p>
            <h2 id="prep-title" className="mt-1 font-display text-[34px] font-extrabold leading-none text-cream">
              You’ll need
            </h2>
            <ul className="mt-5 flex flex-col gap-2">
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
                      className={
                        "flex min-h-16 w-full items-center gap-3 rounded-[20px] px-3 py-2 text-left transition-colors duration-200 " +
                        (on ? "bg-mint-deep/40" : "bg-ink-2 hover:bg-cream/10")
                      }
                    >
                      {hasFoodArt(ing.foodId) ? (
                        <Plate size={48} tone="paper" className={on ? "opacity-70" : ""}>
                          <FoodArt id={ing.foodId} size={36} />
                        </Plate>
                      ) : (
                        <span
                          aria-hidden
                          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-cream/15 font-display text-[16px] font-bold text-cream"
                        >
                          {(food?.name ?? "?").charAt(0)}
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className={"block text-[17px] font-bold leading-snug " + (on ? "text-cream/70 line-through decoration-2" : "text-cream")}>
                          {food?.name ?? ing.foodId}
                        </span>
                        <span className="nums block text-[13px] font-semibold text-cream/70">{amountFor(ing, units)}</span>
                      </span>
                      <span
                        aria-hidden
                        className={
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors duration-150 " +
                          (on ? "bg-mint" : "ring-2 ring-cream/35")
                        }
                      >
                        {on ? (
                          <svg viewBox="0 0 16 16" className="draw-check h-4 w-4" fill="none" stroke="#2a1d17" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
                            <path d="M3.5 8.5 L6.5 11.5 L12.5 4.5" />
                          </svg>
                        ) : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        {phase === "cook" ? (
          <section aria-label="Steps" key={"step-" + currentStep} className="flex min-h-full flex-col">
            {/* progress: one tappable segment per step */}
            <div className="-mx-1 flex gap-1" role="group" aria-label="Cooking progress">
              {recipe.steps.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setCurrentStep(i)}
                  aria-label={"Go to step " + (i + 1)}
                  aria-current={i === currentStep ? "step" : undefined}
                  className="group flex min-h-11 flex-1 items-center px-1"
                >
                  <span
                    className={
                      "h-1.5 w-full rounded-full transition-colors duration-300 " +
                      (i < currentStep ? "bg-cream" : i === currentStep ? "bg-peach" : "bg-cream/20 group-hover:bg-cream/35")
                    }
                  />
                </button>
              ))}
            </div>

            <p className="nums mt-4 flex items-baseline gap-2 font-display font-extrabold leading-none" aria-label={"Step " + (currentStep + 1) + " of " + recipe.steps.length}>
              <span className="text-[104px] tracking-tight text-peach">{two(currentStep + 1)}</span>
              <span className="text-[32px] text-cream/60">/ {two(recipe.steps.length)}</span>
            </p>

            <p className="mt-4 animate-rise text-[26px] font-semibold leading-[1.3] text-cream">{step}</p>

            {stepMins != null ? (
              <div className="mt-8 flex items-center gap-5">
                <Ring
                  size={132}
                  stroke={10}
                  value={running || doneHere ? secondsLeft / Math.max(1, timerTotal) : 1}
                  color={doneHere ? "var(--color-mint)" : "var(--color-butter)"}
                  track="rgba(247,239,228,0.14)"
                  label={running ? "Timer: " + mmss(secondsLeft) + " left" : undefined}
                >
                  <span className="nums font-display text-[28px] font-extrabold leading-none text-cream">
                    {running || doneHere ? mmss(secondsLeft) : two(stepMins) + ":00"}
                  </span>
                </Ring>
                <div className="min-w-0">
                  {running ? (
                    <>
                      <p className="kicker text-butter">Timer running</p>
                      <Button variant="secondary" size="sm" className="mt-2" onClick={() => setTimerStep(null)}>
                        Stop timer
                      </Button>
                    </>
                  ) : doneHere ? (
                    <p className="font-display text-[22px] font-bold text-mint">Timer done</p>
                  ) : (
                    <Button
                      variant="secondary"
                      icon={<Timer />}
                      onClick={() => startTimer(currentStep, stepMins)}
                      aria-label={"Start " + stepMins + " minute timer"}
                    >
                      Start {stepMins} min
                    </Button>
                  )}
                </div>
              </div>
            ) : null}
          </section>
        ) : null}

        {phase === "serve" ? (
          <section aria-labelledby="serve-title" key="serve" className="animate-rise">
            <p className="kicker text-butter">At the table</p>
            <h2 id="serve-title" className="mt-1 font-display text-[34px] font-extrabold leading-none text-cream">
              Serve it safe
            </h2>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Chip tone="sky">{TEXTURE_LABELS[recipe.texture]}</Chip>
              <Chip tone="paper">Stage {recipe.stage}</Chip>
              {verdict ? <SafetyChip verdict={verdict} /> : null}
            </div>

            <div className="mt-5 rounded-[24px] bg-paper p-5 text-cocoa">
              {verdict ? (
                verdict.messages.length > 0 || verdict.warnings.length > 0 ? (
                  <ul className="space-y-2.5">
                    {[...verdict.messages, ...verdict.warnings].map((m, i) => (
                      <li key={i} className="flex flex-wrap items-start gap-1.5 text-[15px] font-bold leading-relaxed text-cocoa">
                        <span>{m}</span>
                        {badgesFor(m)}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[15px] font-bold text-mint-deep">
                    Screened for your baby’s age, allergens and choking rules.
                  </p>
                )
              ) : (
                <p className="text-[15px] text-cocoa-soft">
                  Add your baby’s details to see a personal safety check for this recipe.
                </p>
              )}
            </div>

            {servingTips.length > 0 ? (
              <div className="mt-6">
                <p className="kicker text-cream/70">Serving tips</p>
                <ul className="mt-2 space-y-2">
                  {servingTips.map((tip) => (
                    <li key={tip} className="flex items-start gap-3 text-[16px] leading-relaxed text-cream">
                      <span aria-hidden className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-peach" />
                      {tip}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {storageTips.length > 0 ? (
              <div className="mt-6">
                <p className="kicker text-cream/70">Storage</p>
                <ul className="mt-2 space-y-2">
                  {storageTips.map((tip) => (
                    <li key={tip} className="flex items-start gap-3 text-[16px] leading-relaxed text-cream">
                      <span aria-hidden className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky" />
                      {tip}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {recipe.sourceNote ? (
              <p className="mt-6 border-t border-cream/15 pt-4 text-[13px] leading-relaxed text-cream/70">
                {recipe.sourceNote}
              </p>
            ) : null}
          </section>
        ) : null}
      </div>

      {/* bottom controls */}
      <div className="relative px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        {phase === "prep" ? (
          <Button full size="lg" icon={<ChevronRight />} onClick={() => setPhase("cook")}>
            {readyCount === recipe.ingredients.length ? "Everything’s out. Start cooking" : "Start cooking"}
          </Button>
        ) : phase === "cook" ? (
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Previous step"
              disabled={currentStep === 0}
              onClick={() => setCurrentStep((s) => Math.max(0, s - 1))}
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-ink-2 text-cream transition-[transform,opacity] active:scale-95 disabled:opacity-35"
            >
              <ChevronLeft className="h-7 w-7" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => (lastStep ? setPhase("serve") : setCurrentStep((s) => Math.min(recipe.steps.length - 1, s + 1)))}
              className="flex h-16 flex-1 items-center justify-center gap-2 rounded-full bg-peach font-display text-[19px] font-bold text-white transition-transform active:scale-[0.98]"
            >
              {lastStep ? "Serve it" : "Next step"}
              <ChevronRight className="h-6 w-6" aria-hidden />
            </button>
          </div>
        ) : (
          <Button full size="lg" onClick={() => setLogOpen(true)}>
            All done — how did it go?
          </Button>
        )}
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
    <Suspense fallback={<div className="theme-ink fixed inset-0 z-50" aria-hidden />}>
      <CookMode />
    </Suspense>
  );
}
