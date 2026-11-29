"use client";

/**
 * Cook mode: /cook/[recipeId]?slot=lunch&date=…&back=… (v5 spec §5 Cook).
 *
 * An immersive dark room (the shell hides all chrome on /cook) in three
 * phases: Prep (ingredient checklist), Cook (one step per view, a huge step
 * number, swipe or arrow keys between steps, ring timers with a chime) and
 * Serve (the safety verdict verbatim, serving and storage tips). It ends in
 * "All done. How did it go?", which opens the shared LogSheet. The screen
 * is kept awake while the room is open (best effort).
 */

import {
  ArrowRightIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CheckIcon,
  TimerIcon,
  XIcon,
} from "@phosphor-icons/react";
import { motion, type PanInfo } from "motion/react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Badge, Button, ButtonLink, Callout, Dish, EmptyState, Ring, cn } from "@/components/ds";
import { SafetyChip } from "@/components/safety/safety-chip";
import { LogSheet } from "@/components/today/log-sheet";
import { foodIndex } from "@/data/foods";
import { RECIPES } from "@/data/recipes";
import { useApp } from "@/lib/app-state";
import { checkRecipe } from "@/lib/domain/safety";
import { ageInMonths } from "@/lib/domain/stages";
import { localIsoDate } from "@/lib/domain/tracking";
import { SLOT_ORDER, TEXTURE_LABELS, type MealSlot } from "@/lib/domain/types";
import { amountIn } from "@/components/recipes/amount";
import { ingredientLine, isStorageTip, recipeSource, timeStated } from "@/components/recipes/recipe-source";
import { track } from "@/lib/track";

type ScreenWakeLock = { release: () => Promise<void> };
type WakeLockNavigator = Navigator & {
  wakeLock?: { request: (type: "screen") => Promise<ScreenWakeLock> };
};

/** Keep the screen on while cooking; best effort, always safe to fail. */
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
        // wake lock is a bonus: ignore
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

/** A soft two-tone chime via WebAudio; never throws. */
function chime(): void {
  try {
    const Ctx =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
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
    // audio is a bonus: ignore
  }
}

/** Minutes named in a step ("simmer 10 min"), if any. */
export function minutesIn(step: string): number | null {
  const m = step.match(/(\d+)\s*min/i);
  return m ? parseInt(m[1], 10) : null;
}

function mmss(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
}

type Phase = "prep" | "cook" | "serve";
const PHASES: { id: Phase; label: string }[] = [
  { id: "prep", label: "Prep" },
  { id: "cook", label: "Cook" },
  { id: "serve", label: "Serve" },
];

const two = (n: number) => String(n).padStart(2, "0");

/** Age-only blocks are a calm "not yet", not a hazard. */
const AGE_CODES = new Set(["food_under_min_age", "recipe_age_out_of_range"]);

export function CookMode() {
  const params = useParams<{ recipeId: string }>();
  const searchParams = useSearchParams();
  const app = useApp();
  useWakeLock();

  const recipeIdParam = Array.isArray(params.recipeId) ? params.recipeId[0] : params.recipeId;
  const recipe = useMemo(() => RECIPES.find((r) => r.id === recipeIdParam) ?? null, [recipeIdParam]);
  // checkRecipe wants a mutable Map: copy the readonly index once per mount.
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
  const [direction, setDirection] = useState<1 | -1>(1);
  const [timerStep, setTimerStep] = useState<number | null>(null);
  const [timerTotal, setTimerTotal] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [timerDone, setTimerDone] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);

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
    if (timerStep !== null && secondsLeft === 0 && timerTotal > 0) {
      setTimerDone(true);
      chime();
    }
  }, [secondsLeft, timerStep, timerTotal]);

  // Usage signals: entering the steps, and reaching the end (once each per visit).
  const tracked = useRef({ started: false, finished: false });
  useEffect(() => {
    tracked.current = { started: false, finished: false };
  }, [recipeIdParam]);
  useEffect(() => {
    if (!recipe) return;
    if (phase === "cook" && !tracked.current.started) {
      tracked.current.started = true;
      track("cook_started");
    }
    if (phase === "serve" && !tracked.current.finished) {
      tracked.current.finished = true;
      track("cook_finished");
    }
  }, [phase, recipe]);

  // Each phase change starts at the top of the room.
  useEffect(() => {
    bodyRef.current?.scrollTo?.({ top: 0 });
  }, [phase, currentStep]);

  const stepCount = recipe?.steps.length ?? 0;
  const goTo = (i: number) => {
    const next = Math.max(0, Math.min(stepCount - 1, i));
    setDirection(next >= currentStep ? 1 : -1);
    setCurrentStep(next);
  };

  // Arrow keys walk the steps (hands busy: a knuckle on a keyboard works too).
  useEffect(() => {
    if (phase !== "cook" || logOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === "ArrowRight") {
        setDirection(1);
        setCurrentStep((s) => Math.min(stepCount - 1, s + 1));
      }
      if (e.key === "ArrowLeft") {
        setDirection(-1);
        setCurrentStep((s) => Math.max(0, s - 1));
      }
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
      <div className="fixed inset-0 z-50 overflow-y-auto bg-canvas px-5 py-10">
        <EmptyState
          art={<Dish size={96} />}
          title="That recipe isn't in the library"
          body="It may have been renamed or swapped out. There are plenty more to cook."
          action={<ButtonLink href="/explore">Browse recipes</ButtonLink>}
        />
      </div>
    );
  }

  const units = app.state.profile?.units ?? "us";
  const servings = recipe.servingsPerBatch ?? 1;
  const totalMin = recipe.prepMin + recipe.cookMin;
  const storageTips = (recipe.tips ?? []).filter(isStorageTip);
  const source = recipeSource(recipe);
  const hasTime = timeStated(recipe);
  const servingTips = (recipe.tips ?? []).filter((t) => !storageTips.includes(t));
  const readyCount = recipe.ingredients.filter((i) => checked.has(i.foodId)).length;
  const allReady = readyCount === recipe.ingredients.length;
  const lastStep = currentStep >= recipe.steps.length - 1;
  const safetyLines = verdict ? [...verdict.messages, ...verdict.warnings] : [];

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
  const stopTimer = () => {
    setTimerStep(null);
    setTimerTotal(0);
    setSecondsLeft(0);
    setTimerDone(false);
  };

  const step = recipe.steps[currentStep] ?? "";
  const stepMins = minutesIn(step);
  const timerHere = timerStep === currentStep;
  const running = timerHere && secondsLeft > 0;
  const doneHere = timerHere && timerDone && secondsLeft === 0;
  const elsewhereRunning = timerStep !== null && !timerHere && secondsLeft > 0;

  const onSwipe = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -60 || info.velocity.x < -500) goTo(currentStep + 1);
    else if (info.offset.x > 60 || info.velocity.x > 500) goTo(currentStep - 1);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-fg text-white" data-room="cook">
      {/* Top bar */}
      <header className="flex items-center gap-3 px-3 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-6">
        <Link
          href={backHref}
          aria-label="Close cook mode"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
        >
          <XIcon size={20} weight="bold" aria-hidden />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="line-clamp-2 font-heading text-[16px] font-semibold leading-snug text-white">{recipe.name}</h1>
        </div>
        {elsewhereRunning ? (
          <button
            type="button"
            onClick={() => {
              setPhase("cook");
              goTo(timerStep ?? 0);
            }}
            aria-label={"Timer running on step " + ((timerStep ?? 0) + 1) + ", " + mmss(secondsLeft) + " left"}
            className="tabular inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 text-[15px] font-semibold text-fg"
          >
            <TimerIcon size={18} weight="bold" aria-hidden />
            {mmss(secondsLeft)}
          </button>
        ) : null}
      </header>

      {/* Phase switch */}
      <nav aria-label="Cook mode sections" className="px-3 pt-1 md:px-6">
        <div className="mx-auto grid max-w-xl grid-cols-3 gap-1 rounded-full bg-white/[0.12] p-1">
          {PHASES.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-current={phase === p.id ? "step" : undefined}
              onClick={() => setPhase(p.id)}
              className={cn(
                "min-h-11 rounded-full text-[15px] font-semibold transition-colors duration-150",
                phase === p.id ? "bg-white text-fg" : "text-white/90 hover:bg-white/10 hover:text-white",
              )}
            >
              {p.label}
              {p.id === "prep" ? (
                <span className="tabular ml-1.5 opacity-70">
                  {readyCount}/{recipe.ingredients.length}
                </span>
              ) : null}
            </button>
          ))}
        </div>
      </nav>

      {/* Body */}
      <div ref={bodyRef} className="flex-1 overflow-y-auto overscroll-contain px-5 pb-6 pt-6 md:px-6">
        <div className="mx-auto flex min-h-full max-w-xl flex-col">
          {phase === "prep" ? (
            <section aria-labelledby="prep-title" className="animate-enter">
              <div className="flex items-center gap-4">
                <Dish recipeId={recipe.id} size={96} tone={recipe.mealSlots[0] ?? "neutral"} />
                <div className="min-w-0">
                  <h2 id="prep-title" className="font-heading text-[30px] font-semibold leading-tight tracking-tight text-white">
                    You&rsquo;ll need
                  </h2>
                  <p className="t-callout tabular mt-0.5 text-white/70">
                    Then {recipe.steps.length} {recipe.steps.length === 1 ? "step" : "steps"}
                    {hasTime ? ", about " + totalMin + " min" : ""}.
                    {recipe.servingsPerBatch ? " Makes " + servings + (servings === 1 ? " serving." : " servings.") : ""}
                  </p>
                  {verdict ? <SafetyChip verdict={verdict} className="mt-2 inline-block" /> : null}
                </div>
              </div>
              <p className="t-footnote mt-5 text-white/75">Tap each one as you set it out.</p>
              {verdict?.blocked ? (
                <Callout tone="danger" title="Check before you cook" className="mt-5">
                  <ul className="space-y-1">
                    {verdict.messages.map((m) => (
                      <li key={m} className="text-fg">
                        {m}
                      </li>
                    ))}
                  </ul>
                </Callout>
              ) : null}
              <ul className="mt-2 flex flex-col gap-2">
                {recipe.ingredients.map((ing) => {
                  const on = checked.has(ing.foodId);
                  const food = foods.get(ing.foodId);
                  return (
                    <li key={ing.foodId}>
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        aria-label={ingredientLine(ing, food?.name) + ", " + amountIn(ing, units)}
                        onClick={() => toggleIngredient(ing.foodId)}
                        className={cn(
                          "flex min-h-16 w-full items-center gap-3 rounded-panel px-3 py-2 text-left transition-colors duration-150 active:scale-[0.99]",
                          on ? "bg-white/[0.04]" : "bg-white/10 hover:bg-white/[0.14]",
                        )}
                      >
                        <Dish foodId={ing.foodId} size={48} halo={false} className={on ? "opacity-60" : ""} />
                        <span className="min-w-0 flex-1">
                          <span className={cn("block text-[17px] font-semibold leading-snug", on ? "text-white/75 line-through decoration-2" : "text-white")}>
                            {ingredientLine(ing, food?.name)}
                          </span>
                          <span className="tabular block text-[14px] text-white/70">{amountIn(ing, units)}</span>
                        </span>
                        <span
                          aria-hidden
                          className={cn(
                            "flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors duration-150",
                            on ? "bg-ok-soft text-ok-fg" : "ring-2 ring-inset ring-white/35",
                          )}
                        >
                          {on ? <CheckIcon size={16} weight="bold" /> : null}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          {phase === "cook" ? (
            <section aria-label="Steps" className="flex flex-1 flex-col">
              {/* Progress: one tappable segment per step */}
              <div className="-mx-1 flex gap-1" role="group" aria-label="Cooking progress">
                {recipe.steps.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => goTo(i)}
                    aria-label={"Go to step " + (i + 1)}
                    aria-current={i === currentStep ? "step" : undefined}
                    className="group flex min-h-11 flex-1 items-center px-1"
                  >
                    <span
                      className={cn(
                        "h-1.5 w-full rounded-full transition-colors duration-300",
                        i < currentStep ? "bg-white/75" : i === currentStep ? "bg-brand-soft" : "bg-white/30 group-hover:bg-white/45",
                      )}
                    />
                  </button>
                ))}
              </div>

              {/* Keyed per step: the new step slides in from the side you swiped toward. */}
                <motion.div
                  key={currentStep}
                  initial={{ opacity: 0, x: direction * 48 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ type: "spring", stiffness: 520, damping: 44 }}
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.25}
                  onDragEnd={onSwipe}
                  className="mt-3 flex flex-1 touch-pan-y flex-col rounded-modal bg-white/[0.07] p-5 ring-1 ring-inset ring-white/10 md:p-7"
                >
                  <p
                    className="tabular flex items-baseline gap-3 font-heading font-semibold leading-none"
                    aria-label={"Step " + (currentStep + 1) + " of " + recipe.steps.length}
                  >
                    <span aria-hidden className="text-[96px] tracking-[-0.04em] text-white">
                      {two(currentStep + 1)}
                    </span>
                    <span aria-hidden className="text-[24px] text-white/75">
                      of {two(recipe.steps.length)}
                    </span>
                  </p>

                  <p className="mt-4 text-[26px] font-medium leading-[1.35] text-white md:text-[30px]" aria-live="polite">
                    {step}
                  </p>

                  {stepMins != null ? (
                    <div className="mt-auto flex items-center gap-5 pt-8">
                      <Ring
                        size={128}
                        stroke={9}
                        value={running || doneHere ? secondsLeft / Math.max(1, timerTotal) : 1}
                        trackClass="text-white/15"
                        barClass={doneHere ? "text-ok-soft" : "text-brand-soft"}
                        label={running ? "Timer: " + mmss(secondsLeft) + " left" : doneHere ? "Timer done" : stepMins + " minute timer"}
                      >
                        <span className="tabular font-heading text-[26px] font-semibold leading-none text-white">
                          {running || doneHere ? mmss(secondsLeft) : two(stepMins) + ":00"}
                        </span>
                      </Ring>
                      <div className="min-w-0">
                        {running ? (
                          <>
                            <p className="t-callout text-white/70" role="status">
                              Timer running
                            </p>
                            <Button variant="inverse" size="sm" className="mt-2" onClick={stopTimer}>
                              Stop timer
                            </Button>
                          </>
                        ) : doneHere ? (
                          <p className="font-heading text-[22px] font-semibold text-ok-soft" role="status">
                            Timer done
                          </p>
                        ) : (
                          <Button
                            variant="inverse"
                            icon={<TimerIcon size={20} weight="bold" aria-hidden />}
                            onClick={() => startTimer(currentStep, stepMins)}
                            aria-label={"Start " + stepMins + " minute timer"}
                          >
                            Start {stepMins} min
                          </Button>
                        )}
                      </div>
                    </div>
                  ) : null}

                  <p className="t-footnote pt-6 text-white/75 max-md:hidden">Swipe or use the arrow keys to move between steps.</p>
                </motion.div>
            </section>
          ) : null}

          {phase === "serve" ? (
            <section aria-labelledby="serve-title" className="animate-enter">
              <h2 id="serve-title" className="font-heading text-[32px] font-semibold leading-tight tracking-tight text-white">
                Serve it safe
              </h2>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Badge tone="neutral">{TEXTURE_LABELS[recipe.texture]}</Badge>
                {verdict ? <SafetyChip verdict={verdict} /> : null}
              </div>

              <div className="mt-5 flex flex-col gap-2.5" aria-label="Safety check" role="group">
                {verdict === null ? (
                  <Callout tone="info">Add your baby&rsquo;s details to see a personal safety check for this recipe.</Callout>
                ) : safetyLines.length === 0 ? (
                  <Callout tone="safe">Screened for your baby&rsquo;s age, allergens and choking rules.</Callout>
                ) : (
                  <>
                    {verdict.messages.map((m, i) => (
                      <Callout key={m} tone={AGE_CODES.has(verdict.codes[i] ?? "") ? "info" : "danger"}>
                        <span className="text-fg">{m}</span>
                      </Callout>
                    ))}
                    {verdict.warnings.map((m) => (
                      <Callout key={m} tone="warn">
                        <span className="text-fg">{m}</span>
                      </Callout>
                    ))}
                  </>
                )}
              </div>

              {servingTips.length > 0 ? <TipList title="Serving tips" tips={servingTips} /> : null}
              {storageTips.length > 0 ? (
                <Callout tone="warn" title="Storing it safely" className="mt-7">
                  <ul className="space-y-1">
                    {storageTips.map((t) => (
                      <li key={t} className="text-fg">
                        {t}
                      </li>
                    ))}
                  </ul>
                </Callout>
              ) : null}

              {source ? (
                <p className="t-footnote mt-6 border-t border-white/15 pt-4 text-white/75">
                  Recipe from{" "}
                  <a href={source.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-white underline underline-offset-2">
                    {source.publisher}
                  </a>
                  .
                </p>
              ) : null}
            </section>
          ) : null}
        </div>
      </div>

      {/* Bottom controls: thumb zone */}
      <div className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 md:px-6">
        <div className="mx-auto max-w-xl">
          {phase === "prep" ? (
            <Button
              variant="inverse"
              size="lg"
              block
              trailingIcon={<ArrowRightIcon size={20} weight="bold" aria-hidden />}
              onClick={() => setPhase("cook")}
            >
              {allReady ? "Everything's out. Start cooking" : "Start cooking"}
            </Button>
          ) : phase === "cook" ? (
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Previous step"
                disabled={currentStep === 0}
                onClick={() => goTo(currentStep - 1)}
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition-[transform,opacity,background-color] hover:bg-white/20 active:scale-95 disabled:opacity-35"
              >
                <CaretLeftIcon size={28} weight="bold" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => (lastStep ? setPhase("serve") : goTo(currentStep + 1))}
                className="flex h-16 flex-1 items-center justify-center gap-2 rounded-full bg-white text-[18px] font-semibold text-fg transition-transform active:scale-[0.98]"
              >
                {lastStep ? "Serve it" : "Next step"}
                <CaretRightIcon size={22} weight="bold" aria-hidden />
              </button>
            </div>
          ) : (
            <Button variant="inverse" size="lg" block onClick={() => setLogOpen(true)}>
              All done. How did it go?
            </Button>
          )}
        </div>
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

function TipList({ title, tips }: { title: string; tips: string[] }) {
  return (
    <div className="mt-7">
      <h3 className="t-body-strong text-white">{title}</h3>
      <ul className="mt-2 space-y-2.5">
        {tips.map((tip) => (
          <li key={tip} className="t-body flex items-start gap-3 text-white/85">
            <span aria-hidden className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-brand-soft" />
            {tip}
          </li>
        ))}
      </ul>
    </div>
  );
}
