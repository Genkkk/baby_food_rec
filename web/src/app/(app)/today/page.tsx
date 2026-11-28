/**
 * Today — the home screen (spec v4 §6, "the table is the interface").
 *
 *   large-title header
 *   the day arc: four plates on a sun arc, a "now" sun, logged count inside
 *   one "Pip says" strip (the top nudge, or Pip's one-line day summary)
 *   the Up next placemat: the hero meal at display size
 *   the rest of the day as compact plate rows
 *   quieter secondary moments (tomorrow, health, welcome back, install)
 *
 * The plan generates itself on first visit; logging is one tap on a face;
 * swaps go through the planner.
 */

"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { NudgeRail } from "@/components/agent/nudge-rail";
import { Pip } from "@/components/pip/pip";
import { PipBubble } from "@/components/pip/pip-bubble";
import { LogSheet } from "@/components/today/log-sheet";
import { MealCard } from "@/components/today/meal-card";
import { DayArc } from "@/components/today/day-arc";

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

import { SummaryStrip } from "@/components/today/summary-strip";
import { TodayHeader } from "@/components/today/today-header";
import { SourceLine } from "@/components/source-badge";
import { Button, Card, CardTitle, EmptyState, Group, SectionTitle } from "@/components/ui";
import { PraiseCard } from "@/components/today/praise-card";
import { TomorrowCard } from "@/components/today/tomorrow-card";
import { InstallCard } from "@/components/pwa/install-card";
import { WelcomeBackCard } from "@/components/habit/welcome-back-card";
import { ShareButton } from "@/components/share/share-button";
import { ButtonLink } from "@/components/ui/button-link";
import { HealthMoments } from "@/components/health/health-moments";
import { RECIPES } from "@/data/recipes";
import { useApp } from "@/lib/app-state";
import { ageInMonths } from "@/lib/domain/stages";
import { foodsInRecipe, localIsoDate, slotState, weekSummary } from "@/lib/domain/tracking";
import { track } from "@/lib/track";
import { SLOT_ORDER, type LogAmount, type LogSlot, type MealSlot } from "@/lib/domain/types";
import { slotLabel } from "@/lib/format";
import { openPip } from "@/lib/pip-bus";
import { usePlanner } from "@/lib/use-planner";

/** Print tweaks scoped to this page: chrome hides, the timeline prints tight. */
const PRINT_CSS =
  "@media print {" +
  ".no-print, .no-print * { display: none !important; }" +
  "body > div > header, body > div > nav[aria-label=\"Main\"], body > div > footer { display: none !important; }" +
  "main#main { max-width: none !important; padding: 0 !important; }" +
  "}";

const READINESS_SIGNS = [
  "Sits with little or no support",
  "Steady head control",
  "Watches and reaches for your food",
  "Lost the tongue-thrust reflex — moves food back to swallow",
];

interface LogSheetState {
  open: boolean;
  slot: LogSlot;
  presetAmount?: LogAmount;
  recipeId?: string | null;
}

export default function TodayPage() {
  const app = useApp();
  const { state, hydrated } = app;
  const planner = usePlanner();
  const router = useRouter();
  const [logSheet, setLogSheet] = useState<LogSheetState>({ open: false, slot: "lunch" });
  const [justLogged, setJustLogged] = useState<{ slot: MealSlot; logId: string } | null>(null);
  const [swapNote, setSwapNote] = useState<string | null>(null);
  const generatedFor = useRef<string | null>(null);

  const today = localIsoDate();
  const profile = state.profile;
  const recipesById = useMemo(() => new Map(RECIPES.map((r) => [r.id, r] as const)), []);
  const hasTodayPlan = state.plan?.date === today;
  const ageMonths = profile ? ageInMonths(profile.birthDate) : 0;

  // First run: the plan makes itself (§1.1 — no screen opens on a Generate
  // button). The ref guards StrictMode’s double-render; the server counter
  // tolerates it anyway.
  useEffect(() => {
    if (!hydrated || !profile || ageMonths < 4) return;
    if (hasTodayPlan || planner.loading || planner.quotaHit) return;
    if (app.usageLeftToday <= 0) return;
    if (generatedFor.current === today) return;
    generatedFor.current = today;
    void planner.generate();
  }, [hydrated, profile, ageMonths, hasTodayPlan, planner, app.usageLeftToday, today]);

  const handleSwap = async (slot: MealSlot) => {
    setSwapNote(null);
    const pick = await planner.swap(slot);
    if (!pick) {
      setSwapNote(
        "No safe swap for " +
          slotLabel(slot).toLowerCase() +
          " under your current rules — keeping the original.",
      );
    }
  };

  // ---- waking up ----
  if (!hydrated) {
    return (
      <div className="flex flex-col items-center gap-3 pt-24">
        <Pip mood="thinking" size={64} animated />
        <p className="text-[13px] font-bold text-cocoa-soft">Waking Pip up…</p>
      </div>
    );
  }

  // ---- no baby yet ----
  if (!profile) {
    return (
      <div className="pt-6">
        <EmptyState
          art={<Pip mood="wave" size={64} />}
          title="Set your baby’s table"
          body="Tell Pip a little about your baby and today’s meals plan themselves — safety-screened, with a why for every pick."
          action={
            <Button size="lg" onClick={() => router.push("/onboarding")}>
              Meet Pip
            </Button>
          }
        />
      </div>
    );
  }

  // ---- under 4 months: education, no plan (§4.1) ----
  if (ageMonths < 4) {
    return (
      <div>
        <style>{PRINT_CSS}</style>
        <TodayHeader />
        <Card className="mt-3 p-5">
          <CardTitle sub="Milk only for now">Not at the table just yet</CardTitle>
          <p className="mt-2 text-[14px] leading-relaxed text-cocoa-soft">
            {profile.name} is {ageMonths < 1 ? "new" : ageMonths + " months"} old — breast milk or
            formula is everything {profile.name} needs. Most babies are ready for first foods
            around 6 months, once the signs below show up together.
          </p>
          <ul className="mt-3 space-y-2">
            {READINESS_SIGNS.map((sign) => (
              <li key={sign} className="flex items-start gap-2 text-[14px] font-bold text-cocoa">
                <span
                  aria-hidden
                  className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-soft text-[13px] font-extrabold text-sky-deep"
                >
                  ✓
                </span>
                {sign}
              </li>
            ))}
          </ul>
          <div className="mt-4">
            <SourceLine sources={["WHO", "AAP"]}>Ready-for-solids signs</SourceLine>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => router.push("/explore")}>
              Browse the library
            </Button>
            <Button variant="ghost" onClick={openPip}>
              Ask Pip anything
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const generating = planner.loading && !hasTodayPlan;

  // ---- who is the hero? the next meal, else the latest unlogged one ----
  const states = Object.fromEntries(SLOT_ORDER.map((s) => [s, slotState(s, today, state.logs)])) as Record<
    MealSlot,
    ReturnType<typeof slotState>
  >;
  const nextSlot = SLOT_ORDER.find((s) => states[s] === "next") ?? null;
  const lastOpen = [...SLOT_ORDER].reverse().find((s) => states[s] === "missed") ?? null;
  const allLogged = SLOT_ORDER.every((s) => states[s] === "logged");
  // A just-logged meal stays the hero (Undo / Add note live there) until the
  // next visit, so the placemat doesn't jump away under the parent's thumb.
  const pinned = justLogged && states[justLogged.slot] === "logged" ? justLogged.slot : null;
  const heroSlot: MealSlot | null = hasTodayPlan ? pinned ?? nextSlot ?? lastOpen : null;
  const restSlots = SLOT_ORDER.filter((s) => s !== heroSlot);
  const loggedCount = SLOT_ORDER.filter((s) => states[s] === "logged").length;
  const plannedCount = hasTodayPlan ? SLOT_ORDER.filter((s) => state.plan?.meals[s]).length : 0;

  const renderMeal = (slot: MealSlot, variant: "hero" | "row") => {
    const pick = hasTodayPlan ? state.plan?.meals[slot] ?? null : null;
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
        emptyReason={hasTodayPlan ? state.plan?.slotNotes?.[slot] ?? null : null}
        onSwap={() => void handleSwap(slot)}
        justLogged={justLogged?.slot === slot}
        onUndo={() => {
          if (justLogged) app.removeLog(justLogged.logId);
          setJustLogged(null);
        }}
        onAddNote={() =>
          setLogSheet({
            open: true,
            slot,
            presetAmount: app.logFor(today, slot)?.amount ?? "some",
            recipeId: pick?.recipeId ?? null,
          })
        }
        onLog={(amount) => {
          // TT-17: one tap logs; the sheet is only for notes/reactions.
          const log = app.logMeal({
            date: today,
            mealSlot: slot,
            recipeId: pick?.recipeId ?? null,
            foodIds: pick ? foodsInRecipe(pick.recipeId, []) : [],
            amount,
            reaction: false,
          });
          if (pick?.introducesAllergen && !state.exposures.some((e) => e.group === pick.introducesAllergen)) {
            app.introduceAllergen(pick.introducesAllergen, today);
          }
          setJustLogged({ slot, logId: log.id });
          track("meal_logged", { slot, amount, quick: 1 });
        }}
      />
    );
  };

  return (
    <div className="pb-4">
      <style>{PRINT_CSS}</style>
      <TodayHeader />

      <DayArc
        nodes={SLOT_ORDER.map((slot) => ({
          slot,
          recipeId: hasTodayPlan ? state.plan?.meals[slot]?.recipeId ?? null : null,
          state: states[slot],
          logged: app.logFor(today, slot)?.amount ?? null,
        }))}
      >
        <p className="nums font-display text-[40px] font-extrabold leading-none text-cocoa">
          {loggedCount}
          <span className="text-cocoa-faint">/{plannedCount || 4}</span>
        </p>
        <p className="kicker mt-1.5 text-cocoa-faint">logged today</p>
      </DayArc>
      <SummaryStrip plan={hasTodayPlan ? state.plan : null} />

      <div className="no-print mt-5">
        <NudgeRail fallback={hasTodayPlan && state.plan?.summary ? state.plan.summary : null} />
      </div>

      {planner.offline ? (
        <p className="mt-3 rounded-2xl bg-sky-soft px-4 py-3 text-[14px] font-semibold text-sky-deep">
          Offline plan — Pip planned this on your phone with the same safety rules. It re-syncs when you&apos;re back online.
        </p>
      ) : null}

      {planner.error ? (
        <p role="alert" className="mt-3 rounded-2xl bg-berry-soft px-4 py-3 text-[14px] font-semibold text-berry-deep">
          {planner.error}
        </p>
      ) : null}

      {planner.quotaHit ? (
        <Card tone="peach" className="mt-3 p-5">
          <CardTitle sub="Your plan stays">Today’s free plan is already on the table</CardTitle>
          <p className="mt-1.5 text-[14px] leading-relaxed text-cocoa-soft">
            That’s today’s free plan used. TinyTable Pro unlocks unlimited plans and swaps, the
            pantry planner and the allergen scheduler — and the meals on the table now stay either way.
          </p>
          <div className="mt-3">
            <Button variant="ink" onClick={() => router.push("/pricing")}>See Pro</Button>
          </div>
        </Card>
      ) : null}

      {generating ? (
        <section className="mt-5" aria-busy="true">
          <h2 className="sr-only">Today’s table</h2>
          <div className="flex items-center gap-3 px-1">
            <Pip mood="thinking" size={40} animated />
            <p className="font-display text-[19px] font-bold text-cocoa">Setting the table…</p>
          </div>
          <div aria-hidden className="mt-3 flex h-[420px] animate-pulse flex-col items-center justify-center rounded-[28px] bg-butter-soft">
            <div className="h-[188px] w-[188px] rounded-full bg-paper/80" />
            <div className="mt-6 h-6 w-2/3 rounded-full bg-paper/80" />
          </div>
          <div aria-hidden className="mt-3 space-y-px overflow-hidden rounded-card bg-paper shadow-card">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex animate-pulse items-center gap-4 px-4 py-4">
                <div className="h-16 w-16 rounded-full bg-cream-deep" />
                <div className="h-4 flex-1 rounded-full bg-cream-deep" />
              </div>
            ))}
          </div>
        </section>
      ) : (
        <>
          <section className="mt-5" aria-labelledby="today-table">
            <h2 id="today-table" className="sr-only">
              Today’s table
            </h2>
            {heroSlot ? (
              <div id={"meal-" + heroSlot} className="scroll-mt-6 animate-rise">
                {renderMeal(heroSlot, "hero")}
              </div>
            ) : allLogged ? (
              <div className="no-print">
                <PraiseCard />
              </div>
            ) : null}
          </section>

          <section className="mt-8">
            <SectionTitle kicker={heroSlot ? "The rest of the day" : undefined}>
              {heroSlot ? "Also on the table" : "Today’s table"}
            </SectionTitle>
            <Group>
              <ul className="divide-y divide-line">
                {restSlots.map((slot) => (
                  <li key={slot} id={"meal-" + slot} className="scroll-mt-6">
                    {renderMeal(slot, "row")}
                  </li>
                ))}
              </ul>
            </Group>
          </section>
        </>
      )}

      {swapNote ? (
        <div className="mt-3 flex items-start gap-2">
          <PipBubble mood="thinking" tone="butter" className="min-w-0 flex-1">
            {swapNote}
          </PipBubble>
          <Button variant="ghost" size="sm" className="h-11" onClick={() => setSwapNote(null)}>
            Got it
          </Button>
        </div>
      ) : null}

      <div className="no-print mt-4 flex flex-wrap items-center gap-2">
        <ButtonLink href="/week" variant="secondary">
          Plan the week
        </ButtonLink>
        {hasTodayPlan && state.plan ? (
          <ShareButton
            title={`Today's table for ${profile.name || "baby"}`}
            days={[state.plan]}
            babyName={profile.name || "baby"}
            date={today}
            profileUnits={profile.units}
            label="Share today's table"
            size="md"
          />
        ) : null}
        {app.isPro ? (
          <Button variant="ghost" onClick={() => window.print()}>
            Print today
          </Button>
        ) : (
          <Button variant="ghost" onClick={() => router.push("/pricing")}>
            Print · Pro
          </Button>
        )}
        <Button variant="ghost" onClick={openPip}>
          Ask Pip
        </Button>
      </div>

      {/* Quieter moments live below the meals: the table comes first. */}
      <div className="no-print mt-8 space-y-3 empty:hidden">
        {heroSlot || !allLogged ? <PraiseCard /> : null}
        <TomorrowCard />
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
