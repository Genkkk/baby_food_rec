/**
 * Today — the home screen (brief §4.1). Header + summary strip + one nudge
 * + the vertical meal timeline. The plan generates itself on first visit;
 * logging is one tap on a face; swaps go through the planner.
 */

"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { NudgeRail } from "@/components/agent/nudge-rail";
import { Pip } from "@/components/pip/pip";
import { PipBubble } from "@/components/pip/pip-bubble";
import { LogSheet } from "@/components/today/log-sheet";
import { MealCard } from "@/components/today/meal-card";
import { MealSlotIcon } from "@/components/food-art/icons";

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

/** Timeline node ring colour per slot (the node itself is a white medallion). */
const SLOT_RING: Record<(typeof SLOT_ORDER)[number], string> = {
  breakfast: "border-butter",
  lunch: "border-peach",
  snack: "border-mint",
  dinner: "border-lilac",
};
import { SummaryStrip } from "@/components/today/summary-strip";
import { TodayHeader } from "@/components/today/today-header";
import { SourceLine } from "@/components/source-badge";
import { Button, Card, CardTitle, EmptyState, SectionTitle } from "@/components/ui";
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

  return (
    <div className="pb-4">
      <style>{PRINT_CSS}</style>
      <TodayHeader />
      <SummaryStrip plan={state.plan} />

      <div className="no-print mt-3">
        <PraiseCard />
        <TomorrowCard />
        <WelcomeBackMount />
        <HealthMoments />
        <NudgeRail />
        <InstallCard />
      </div>

      {planner.offline ? (
        <p className="mt-3 rounded-input border-2 border-sky bg-sky-soft/70 px-3 py-2 text-[13px] font-bold text-sky-deep">
          Offline plan — Pip planned this on your phone with the same safety rules. It re-syncs when you&apos;re back online.
        </p>
      ) : null}

      {planner.error ? (
        <p
          role="alert"
          className="mt-3 rounded-input border-2 border-berry bg-berry-soft/60 px-3 py-2 text-[13px] font-bold text-berry-deep"
        >
          {planner.error}
        </p>
      ) : null}

      {planner.quotaHit ? (
        <Card tone="peach" className="mt-3 p-4">
          <CardTitle sub="Your plan stays">Today’s free plan is already on the table</CardTitle>
          <p className="mt-1.5 text-[13px] leading-relaxed text-cocoa-soft">
            That’s today’s free plan used. TinyTable Pro unlocks unlimited plans and swaps, the
            pantry planner and the allergen scheduler — and the meals on the table now stay either way.
          </p>
          <div className="mt-3">
            <Button onClick={() => router.push("/pricing")}>See Pro</Button>
          </div>
        </Card>
      ) : null}

      {generating ? (
        <section className="mt-4">
          <SectionTitle>Today’s table</SectionTitle>
          <PipBubble mood="thinking" tone="butter">
            Setting the table…
          </PipBubble>
          <div className="mt-3 space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                aria-hidden
                className="h-44 animate-pulse rounded-card border-2 border-line bg-paper/70"
              />
            ))}
          </div>
        </section>
      ) : (
        <section className="mt-4">
          <SectionTitle>Today’s table</SectionTitle>
          <div className="relative">
            <div
              aria-hidden
              className="absolute bottom-6 left-[17px] top-6 border-l-2 border-dashed border-line-strong"
            />
          <ul className="stagger space-y-3">
            {SLOT_ORDER.map((slot) => {
              const pick = hasTodayPlan ? state.plan?.meals[slot] ?? null : null;
              const recipe = pick ? recipesById.get(pick.recipeId) ?? null : null;
              return (
                <li key={slot} className="flex gap-3">
                  <span
                    aria-hidden
                    className={
                      "mt-6 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[2.5px] bg-white shadow-sticker " +
                      SLOT_RING[slot]
                    }
                  >
                    <MealSlotIcon slot={slot} size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <MealCard
                      slot={slot}
                      date={today}
                      pick={pick}
                      recipe={recipe}
                      state={slotState(slot, today, state.logs)}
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
                  </div>
                </li>
              );
            })}
            </ul>
          </div>
        </section>
      )}

      {swapNote ? (
        <div className="mt-3 flex items-start gap-2">
          <PipBubble mood="thinking" tone="butter" className="min-w-0 flex-1">
            {swapNote}
          </PipBubble>
          <Button variant="ghost" size="sm" onClick={() => setSwapNote(null)}>
            Got it
          </Button>
        </div>
      ) : null}

      <div className="no-print mt-5 flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="sm" onClick={openPip}>
          Ask Pip
        </Button>
        <ButtonLink href="/week" variant="ghost" size="sm">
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
          />
        ) : null}
        {app.isPro ? (
          <Button variant="ghost" size="sm" onClick={() => window.print()}>
            Print today
          </Button>
        ) : (
          <Button variant="ghost" size="sm" onClick={() => router.push("/pricing")}>
            Print · Pro
          </Button>
        )}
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
