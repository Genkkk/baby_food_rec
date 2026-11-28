/**
 * Today: the home screen and the product's main loop (spec v5 §5).
 *
 *   what to feed now -> how to make it -> one-tap log -> evening: tomorrow
 *
 *   large-title greeting (date overline, one quiet summary line)
 *   the day timeline: four steps, logged / next / not logged, tap to focus
 *   the Up next hero: Dish, name, why, time, "How to make it", Swap, log row
 *   one Pip note (the top nudge, or the plan's one-line summary)
 *   the rest of the day as a List with Dish thumbnails
 *   quieter secondary content: tomorrow, praise, welcome back, health, install
 *
 * The plan sets itself on first visit; logging is one tap with an Undo
 * toast; notes and reactions open the LogSheet; swaps go through the planner.
 */

"use client";

import { BowlFoodIcon, CalendarDotsIcon, CheckCircleIcon, CloudSlashIcon, CloudWarningIcon, HourglassMediumIcon, PrinterIcon, SparkleIcon } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { NudgeRail } from "@/components/agent/nudge-rail";
import { PackNote } from "@/components/daycare/pack-note";
import {
  Button,
  ButtonLink,
  Callout,
  EmptyState,
  List,
  Panel,
  SectionHeader,
  Skeleton,
  useToast,
} from "@/components/ds";
import { WelcomeBackCard } from "@/components/habit/welcome-back-card";
import { HealthMoments } from "@/components/health/health-moments";
import { InstallCard } from "@/components/pwa/install-card";
import { ShareButton } from "@/components/share/share-button";
import { SourceLine } from "@/components/source-badge";
import { DayTimeline } from "@/components/today/day-arc";
import { LOG_LABELS } from "@/components/today/log-choices";
import { LogSheet } from "@/components/today/log-sheet";
import { MealCard } from "@/components/today/meal-card";
import { shortAllergen } from "@/components/today/meal-facts";
import { PraiseCard } from "@/components/today/praise-card";
import { SummaryStrip } from "@/components/today/summary-strip";
import { TodayHeader } from "@/components/today/today-header";
import { EVENING_HOUR, TomorrowCard } from "@/components/today/tomorrow-card";
import { RECIPES } from "@/data/recipes";
import { useApp } from "@/lib/app-state";
import { ageInMonths } from "@/lib/domain/stages";
import { foodsInRecipe, localIsoDate, slotState, weekSummary, type SlotState } from "@/lib/domain/tracking";
import { SLOT_ORDER, type LogAmount, type LogSlot, type MealSlot } from "@/lib/domain/types";
import { recipeName, slotLabel } from "@/lib/format";
import { track } from "@/lib/track";
import { usePlanner } from "@/lib/use-planner";

/** Print tweaks scoped to this page: app chrome and interactive bits hide. */
const PRINT_CSS =
  "@media print {" +
  ".no-print, .no-print * { display: none !important; }" +
  "aside, nav[aria-label=\"Main\"], body footer, header.sticky, [aria-live] { display: none !important; }" +
  "main#main { max-width: none !important; padding: 0 !important; }" +
  "}";

const READINESS_SIGNS = [
  "Sits with little or no support",
  "Has steady head control",
  "Watches and reaches for your food",
  "Has lost the tongue-thrust reflex and moves food back to swallow",
];

interface LogSheetState {
  open: boolean;
  slot: LogSlot;
  presetAmount?: LogAmount;
  recipeId?: string | null;
}

/** Shows the welcome-back card when a streak of 2+ days has collapsed (TT-11). */
function WelcomeBackMount() {
  const { state } = useApp();
  const today = localIsoDate();
  const streak = weekSummary(state.logs, state.plan, [], new Date(today + "T12:00:00")).streak;
  const lastLog = state.logs.reduce((m, l) => (l.date > m ? l.date : m), "");
  const gap = lastLog ? Math.round((Date.parse(today) - Date.parse(lastLog)) / 86400000) : 0;
  if (state.praise.lastStreak < 2 || streak > 0 || gap < 2) return null;
  return <WelcomeBackCard lastStreak={state.praise.lastStreak} />;
}

/** A composed degraded state: icon, title, one line, one primary action and one way around. */
function DegradedState({
  icon,
  title,
  body,
  primary,
  secondary,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  primary: ReactNode;
  secondary?: ReactNode;
}) {
  return (
    <Panel as="div" className="px-5 py-8 text-center md:px-8 md:py-10">
      <span aria-hidden className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-brand">
        {icon}
      </span>
      <h2 className="t-headline mt-4 text-fg">{title}</h2>
      <p className="t-callout mx-auto mt-1.5 max-w-[36ch] text-fg-muted">{body}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {primary}
        {secondary}
      </div>
    </Panel>
  );
}

/** Shape-matched placeholder for the hero and the day list. */
function TableSkeleton({ label }: { label?: string }) {
  return (
    <div aria-busy="true">
      {label ? (
        <p className="t-footnote mb-3 flex items-center gap-2 font-semibold text-fg-muted" role="status">
          <SparkleIcon size={16} weight="fill" aria-hidden className="text-brand motion-safe:animate-pulse" />
          {label}
        </p>
      ) : null}
      <div aria-hidden className="rounded-panel bg-surface p-5 shadow-raised">
        <div className="flex justify-between">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-16" />
        </div>
        <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:gap-6">
          <Skeleton className="h-[152px] w-[152px] shrink-0 rounded-full" />
          <div className="flex w-full flex-col items-center gap-2.5 sm:items-start">
            <Skeleton className="h-7 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </div>
        <div className="mt-5 grid grid-cols-[1fr_auto] gap-2">
          <Skeleton className="h-[52px] rounded-full" />
          <Skeleton className="h-[52px] w-24 rounded-full" />
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2 border-t border-hairline pt-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[68px]" />
          ))}
        </div>
      </div>
      <div aria-hidden className="mt-8 overflow-hidden rounded-panel bg-surface shadow-raised">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3 border-b border-hairline px-4 py-3 last:border-b-0">
            <Skeleton className="h-[52px] w-[52px] rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function TodayPage() {
  const app = useApp();
  const { state, hydrated } = app;
  const planner = usePlanner();
  const toast = useToast();
  const [logSheet, setLogSheet] = useState<LogSheetState>({ open: false, slot: "lunch" });
  /** The meal in the hero: picked by the parent, or the one just logged (so it doesn't jump away under her thumb). */
  const [focus, setFocus] = useState<{ slot: MealSlot; by: "user" | "log" } | null>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const generatedFor = useRef<string | null>(null);

  const today = localIsoDate();
  const profile = state.profile;
  const recipesById = useMemo(() => new Map(RECIPES.map((r) => [r.id, r] as const)), []);
  const hasTodayPlan = state.plan?.date === today;
  const ageMonths = profile ? ageInMonths(profile.birthDate) : 0;

  // First run: the plan makes itself (no screen opens on a Generate button).
  // The ref guards StrictMode's double effect; the server counter tolerates it anyway.
  useEffect(() => {
    if (!hydrated || !profile || ageMonths < 4) return;
    if (hasTodayPlan || planner.loading || planner.quotaHit) return;
    if (app.usageLeftToday <= 0) return;
    if (generatedFor.current === today) return;
    generatedFor.current = today;
    void planner.generate();
  }, [hydrated, profile, ageMonths, hasTodayPlan, planner, app.usageLeftToday, today]);

  // ---- waking up ----
  if (!hydrated) {
    return (
      <div aria-busy="true">
        <div className="pb-5 pt-2" aria-hidden>
          <Skeleton className="mb-2 h-3.5 w-40" />
          <Skeleton className="h-8 w-64" />
        </div>
        <TableSkeleton />
        <span className="sr-only" role="status">
          Loading today
        </span>
      </div>
    );
  }

  // ---- no baby yet ----
  if (!profile) {
    return (
      <EmptyState
        className="pt-16"
        art={
          <span aria-hidden className="flex h-20 w-20 items-center justify-center rounded-full bg-brand-soft text-brand">
            <BowlFoodIcon size={40} weight="duotone" />
          </span>
        }
        title="Set your baby's table"
        body="Tell us a little about your baby and today's meals plan themselves: safety-screened, with a reason for every pick."
        action={
          <ButtonLink href="/onboarding" size="lg">
            Get started
          </ButtonLink>
        }
      />
    );
  }

  // ---- under 4 months: education, no plan ----
  if (ageMonths < 4) {
    return (
      <div>
        <style>{PRINT_CSS}</style>
        <TodayHeader subtitle="Milk only for now" />
        <Panel as="section" aria-labelledby="readiness-title">
          <h2 id="readiness-title" className="t-headline text-fg">
            Not at the table just yet
          </h2>
          <p className="t-body mt-2 text-fg-muted">
            {profile.name} is {ageMonths < 1 ? "brand new" : ageMonths + " months"} old. Breast milk or formula is everything{" "}
            {profile.name} needs right now. Most babies are ready for first foods around 6 months, once these signs show up
            together.
          </p>
          <ul className="mt-4 space-y-3">
            {READINESS_SIGNS.map((sign) => (
              <li key={sign} className="t-body-strong flex items-start gap-3 text-fg">
                <CheckCircleIcon size={22} weight="fill" aria-hidden className="mt-px shrink-0 text-brand" />
                {sign}
              </li>
            ))}
          </ul>
          <div className="mt-4">
            <SourceLine sources={["WHO", "AAP"]}>Ready-for-solids signs</SourceLine>
          </div>
          <ButtonLink href="/explore" variant="secondary" className="mt-5">
            Browse the food library
          </ButtonLink>
        </Panel>
      </div>
    );
  }

  const generating = planner.loading && !hasTodayPlan;
  const plan = hasTodayPlan ? state.plan : null;

  // ---- which meal is the hero? ----
  const states = Object.fromEntries(SLOT_ORDER.map((s) => [s, slotState(s, today, state.logs)])) as Record<MealSlot, SlotState>;
  const nextSlot = SLOT_ORDER.find((s) => states[s] === "next") ?? null;
  const lastOpen = [...SLOT_ORDER].reverse().find((s) => states[s] === "missed") ?? null;
  const allLogged = SLOT_ORDER.every((s) => states[s] === "logged");
  const focusSlot = focus && !(focus.by === "log" && allLogged) ? focus.slot : null;
  const heroSlot: MealSlot | null = plan ? focusSlot ?? nextSlot ?? lastOpen : null;
  const restSlots = SLOT_ORDER.filter((s) => s !== heroSlot);
  const dayDone = plan != null && heroSlot == null && allLogged;

  const bringToHero = (slot: MealSlot) => {
    setFocus({ slot, by: "user" });
    track("today_focus", { slot });
    requestAnimationFrame(() => {
      const el = heroRef.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top;
      if (top < 56 || top > window.innerHeight * 0.45) {
        const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        el.scrollIntoView?.({ block: "start", behavior: reduce ? "auto" : "smooth" });
      }
    });
  };

  const handleSwap = async (slot: MealSlot) => {
    const pick = await planner.swap(slot);
    if (pick) {
      toast.show({ message: `${slotLabel(slot)} is now ${recipeName(pick.recipeId) || "a new pick"}` });
    } else {
      toast.show({ message: `No safe swap for ${slotLabel(slot).toLowerCase()} under your rules. Keeping the original.` });
    }
  };

  const logSlot = (slot: MealSlot, amount: LogAmount) => {
    const pick = plan?.meals[slot] ?? null;
    const previous = app.logFor(today, slot);
    // One tap logs (TT-17); the sheet is only for notes and reactions.
    const log = app.logMeal({
      date: today,
      mealSlot: slot,
      recipeId: pick?.recipeId ?? null,
      foodIds: pick ? foodsInRecipe(pick.recipeId, []) : [],
      amount,
      reaction: previous?.reaction ?? false,
      reactionNote: previous?.reactionNote,
      note: previous?.note,
    });
    const firstTaste =
      pick?.introducesAllergen && !state.exposures.some((e) => e.group === pick.introducesAllergen) ? pick.introducesAllergen : null;
    if (firstTaste) app.introduceAllergen(firstTaste, today);
    setFocus({ slot, by: "log" });
    track("meal_logged", { slot, amount, quick: 1 });
    toast.show({
      message: firstTaste
        ? `${slotLabel(slot)} logged. First ${shortAllergen(firstTaste)} taste: watch for 2 days.`
        : `${slotLabel(slot)} logged: ${LOG_LABELS[amount].toLowerCase()}`,
      action: {
        label: "Undo",
        onClick: () => {
          if (previous) {
            const { id: _id, createdAt: _at, ...rest } = previous;
            void _id;
            void _at;
            app.logMeal(rest);
          } else {
            app.removeLog(log.id);
          }
        },
      },
    });
  };

  const openSheet = (slot: MealSlot) =>
    setLogSheet({
      open: true,
      slot,
      presetAmount: app.logFor(today, slot)?.amount ?? "some",
      recipeId: plan?.meals[slot]?.recipeId ?? null,
    });

  const renderMeal = (slot: MealSlot, variant: "hero" | "row") => {
    const pick = plan?.meals[slot] ?? null;
    const recipe = pick ? recipesById.get(pick.recipeId) ?? null : null;
    return (
      <MealCard
        variant={variant}
        slot={slot}
        date={today}
        pick={pick}
        recipe={recipe}
        state={states[slot]}
        units={profile.units}
        swapping={planner.swappingSlot === slot}
        rejected={app.isRejected(slot)}
        currentLog={app.logFor(today, slot)}
        emptyReason={plan?.slotNotes?.[slot] ?? null}
        onSwap={() => void handleSwap(slot)}
        onLog={(amount) => logSlot(slot, amount)}
        onAddNote={() => openSheet(slot)}
        onSelect={variant === "row" ? () => bringToHero(slot) : undefined}
        label={variant === "hero" && slot === nextSlot ? "Up next" : undefined}
        nextSlot={variant === "hero" && nextSlot !== slot ? nextSlot : null}
        onNext={() => {
          if (nextSlot) bringToHero(nextSlot);
        }}
        extra={variant === "hero" && recipe ? <PackNote slot={slot} recipe={recipe} date={today} onSwap={() => void handleSwap(slot)} /> : undefined}
      />
    );
  };

  return (
    <div>
      <style>{PRINT_CSS}</style>
      <TodayHeader subtitle={plan ? <SummaryStrip plan={plan} /> : undefined} />

      {plan ? (
        <div className="no-print -mx-1">
          <DayTimeline
            selected={heroSlot}
            onSelect={bringToHero}
            nodes={SLOT_ORDER.map((slot) => ({
              slot,
              recipeId: plan.meals[slot]?.recipeId ?? null,
              state: states[slot],
              logged: app.logFor(today, slot)?.amount ?? null,
            }))}
          />
        </div>
      ) : null}

      {/* ---- status: offline, error, quota ---- */}
      <div className="no-print mt-4 space-y-3 empty:hidden">
        {planner.offline ? (
          <Callout tone="info" icon={<CloudSlashIcon size={20} weight="fill" aria-hidden />} title="Planned offline">
            Pip planned this on your phone with the same safety rules. It re-syncs when you&apos;re back online.
          </Callout>
        ) : null}
        {planner.error ? (
          <div role="alert">
            <Callout tone="warn">{planner.error}</Callout>
          </div>
        ) : null}
        {planner.quotaHit && plan ? (
          <Callout
            tone="info"
            title="Today's free plan is already on the table"
            action={
              <ButtonLink href="/pricing" variant="secondary">
                See Pro
              </ButtonLink>
            }
          >
            Pro unlocks unlimited plans and swaps, the pantry planner and the allergen scheduler. The meals on the table stay either
            way.
          </Callout>
        ) : null}
      </div>

      {/* ---- the hero ---- */}
      <section aria-label="Up next" className="mt-4">
        {generating ? (
          <TableSkeleton label="Pip is setting today's table" />
        ) : heroSlot ? (
          <div ref={heroRef} id={"meal-" + heroSlot} key={heroSlot} className="scroll-mt-20 animate-enter">
            {renderMeal(heroSlot, "hero")}
          </div>
        ) : dayDone ? (
          <div ref={heroRef} className="no-print space-y-3">
            <PraiseCard />
            <TomorrowCard />
            {new Date().getHours() < EVENING_HOUR ? (
              <Panel tone="sunken" className="flex items-center gap-3">
              <CheckCircleIcon size={24} weight="fill" aria-hidden className="shrink-0 text-brand" />
              <p className="t-callout text-fg">
                All four meals logged today.{" "}
                <span className="text-fg-muted">Tomorrow&apos;s table appears here this evening.</span>
              </p>
              </Panel>
            ) : null}
          </div>
        ) : !plan ? (
          planner.quotaHit || (!app.isPro && app.usageLeftToday <= 0) ? (
            <DegradedState
              icon={<HourglassMediumIcon size={28} weight="duotone" aria-hidden />}
              title="Today's free plan is used up"
              body={`A new plan arrives at midnight. Until then, browse recipes screened for ${profile.name || "your baby"}, or get unlimited plans with Pro.`}
              primary={<ButtonLink href="/pricing">See Pro</ButtonLink>}
              secondary={
                <ButtonLink href="/explore" variant="secondary">
                  Browse recipes
                </ButtonLink>
              }
            />
          ) : (
            <DegradedState
              icon={<CloudWarningIcon size={28} weight="duotone" aria-hidden />}
              title="Pip couldn't set the table"
              body="The planner didn't answer just now. Your profile and logs are safe on this phone."
              primary={
                <Button loading={planner.loading} onClick={() => void planner.generate()}>
                  Try again
                </Button>
              }
              secondary={
                <ButtonLink href="/explore" variant="secondary">
                  Browse recipes
                </ButtonLink>
              }
            />
          )
        ) : null}
      </section>

      {/* ---- one Pip note ---- */}
      {!generating ? (
        <div className="no-print mt-5">
          <NudgeRail fallback={plan?.summary ? plan.summary : null} />
        </div>
      ) : null}

      {/* ---- the rest of the day ---- */}
      {plan && !generating ? (
        <section className="mt-8" aria-labelledby="rest-of-day">
          <SectionHeader id="rest-of-day" title={dayDone ? "Today's meals" : "Also today"} />
          <List>
            {restSlots.map((slot) => (
              <li key={slot} id={"meal-" + slot} className="scroll-mt-20">
                {renderMeal(slot, "row")}
                {plan.meals[slot] && recipesById.get(plan.meals[slot]!.recipeId) ? (
                  // Daycare lunch note (TT-10): a sibling of the row button, never nested in it.
                  <div className="-mt-1 px-4 pb-3 pl-[80px] empty:hidden">
                    <PackNote
                      slot={slot}
                      recipe={recipesById.get(plan.meals[slot]!.recipeId)!}
                      date={today}
                      onSwap={() => void handleSwap(slot)}
                    />
                  </div>
                ) : null}
              </li>
            ))}
          </List>
        </section>
      ) : null}

      <div className="no-print mt-4 flex flex-wrap items-center gap-2">
        <ButtonLink href="/week" variant="secondary" icon={<CalendarDotsIcon size={18} aria-hidden />}>
          Plan the week
        </ButtonLink>
        {plan ? (
          <ShareButton
            title={`Today's table for ${profile.name || "baby"}`}
            days={[plan]}
            babyName={profile.name || "baby"}
            date={today}
            profileUnits={profile.units}
            label="Share today"
            size="md"
          />
        ) : null}
        {plan ? (
          app.isPro ? (
            <Button variant="secondary" icon={<PrinterIcon size={18} aria-hidden />} onClick={() => window.print()}>
              Print
            </Button>
          ) : (
            <ButtonLink href="/pricing" variant="secondary" icon={<PrinterIcon size={18} aria-hidden />}>
              Print with Pro
            </ButtonLink>
          )
        ) : null}
      </div>

      {/* Quieter moments live below the meals: the table comes first. */}
      <div className="no-print mt-10 space-y-3 empty:hidden">
        {dayDone ? null : <PraiseCard />}
        {dayDone ? null : <TomorrowCard />}
        <WelcomeBackMount />
        <HealthMoments />
        <InstallCard />
      </div>

      <LogSheet
        open={logSheet.open}
        onClose={() => setLogSheet((s) => ({ ...s, open: false }))}
        slot={logSheet.slot}
        date={today}
        recipeId={logSheet.recipeId}
        presetAmount={logSheet.presetAmount}
      />
    </div>
  );
}
