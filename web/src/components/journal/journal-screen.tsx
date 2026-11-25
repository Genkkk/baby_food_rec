"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Printer } from "lucide-react";
import { useApp } from "@/lib/app-state";
import { displayGroupStates } from "./allergens/allergen-grid";
import { buildInsights, localIsoDate, weekSummary } from "@/lib/domain/tracking";
import type { AllergenGroup, LogSlot, MealLog } from "@/lib/domain/types";
import { formatDateShort } from "@/lib/format";
import { Button, Card, EmptyState, SectionTitle, Sticker } from "@/components/ui";
import { WeekStrip } from "./week-strip";
import { WeekSummaryCard } from "./week-summary-card";
import { RewardStickers } from "./reward-stickers";
import { LearnedCard } from "./learned-card";
import { InsightList } from "./insight-list";
import { AddMealSheet } from "./add-meal-sheet";
import { DaySheet, defaultSlotFor } from "./day-sheet";
import { VerdictSheet } from "./verdict-sheet";
import { PaywallSheet } from "./paywall-sheet";
import { PediatricianSheet } from "./pediatrician-summary";
import { Pip } from "./art";

/**
 * /journal — "how has eating been going?" (brief `4.3): the week strip, this
 * week's numbers, Pip's notes, add-a-meal, the allergen map link and the
 * Pro pediatrician summary. Everything reads from useApp(); the only clock
 * read is localIsoDate() at render.
 */
export function JournalScreen() {
  const { state, hydrated, isPro } = useApp();
  const [day, setDay] = useState<string | null>(null);
  const [meal, setMeal] = useState<{ date: string; slot: LogSlot; editing: MealLog | null } | null>(null);
  const [verdict, setVerdict] = useState<AllergenGroup | null>(null);
  const [paywall, setPaywall] = useState<{ open: boolean; feature: string }>({ open: false, feature: "" });
  const [summaryOpen, setSummaryOpen] = useState(false);

  // /journal?print=1 (graduation card, pediatrician one-pager): open the
  // summary and send it to the print dialog once.
  useEffect(() => {
    if (typeof window === "undefined" || !hydrated) return;
    if (new URLSearchParams(window.location.search).get("print") !== "1") return;
    setSummaryOpen(true);
    const t = window.setTimeout(() => window.print(), 400);
    window.history.replaceState(null, "", "/journal");
    return () => window.clearTimeout(t);
  }, [hydrated]);

  const summary = useMemo(
    () => weekSummary(state.logs, state.plan, state.exposures),
    [state.logs, state.plan, state.exposures],
  );
  const insights = useMemo(
    () => buildInsights(state.logs, state.exposures, state.history, undefined, state.plan),
    [state.logs, state.exposures, state.history, state.plan],
  );
  const allergenStates = useMemo(
    () => displayGroupStates(state.exposures, state.profile?.allergenAvoid ?? []),
    [state.exposures, state.profile],
  );

  if (!hydrated) return null;

  const today = localIsoDate();
  const first = summary.days[0];
  const last = summary.days[summary.days.length - 1];
  const range = first && last ? `${formatDateShort(first.date)} – ${formatDateShort(last.date)}` : "";
  const cleared = allergenStates.filter((s) => s.status === "cleared").length;
  const watching = allergenStates.filter((s) => s.status === "observing").length;
  const reacted = allergenStates.filter((s) => s.status === "reacted").length;
  const toGo = allergenStates.filter((s) => s.status === "untried").length;
  const todayLogged = state.logs.some((l) => l.date === today);

  const openDay = (date: string, logId?: string) => {
    if (logId) {
      const log = state.logs.find((l) => l.id === logId);
      if (log) {
        setMeal({ date, slot: log.mealSlot, editing: log });
        return;
      }
    }
    setDay(date);
  };
  const addMeal = (date: string, slot?: LogSlot) => {
    setDay(null);
    setMeal({ date, slot: slot ?? defaultSlotFor(state.logs, date, today), editing: null });
  };

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[30px] font-extrabold leading-tight tracking-tight text-cocoa">Journal</h1>
          <p className="text-[14px] text-cocoa-soft">
            {range}
            {state.profile ? ` · ${state.profile.name}` : ""}
          </p>
        </div>
        <Button variant="primary" onClick={() => addMeal(today)}>
          Add a meal
        </Button>
      </header>

      <WeekStrip days={summary.days} selectedDate={day} onSelect={openDay} />

      <WeekSummaryCard summary={summary} />

      <RewardStickers />

      <LearnedCard />

      {summary.mealsLogged === 0 && !todayLogged ? (
        <EmptyState
          art={<Pip mood="thinking" size={56} />}
          title="Nothing logged this week"
          body="Tap the faces on Today after a meal, or add one here — Pip learns what works from what you log."
          action={
            <Button variant="primary" onClick={() => addMeal(today)}>
              Add a meal
            </Button>
          }
        />
      ) : null}

      <InsightList insights={insights} onVerdict={setVerdict} />

      <section aria-labelledby="more-heading">
        <SectionTitle>
          <span id="more-heading">More</span>
        </SectionTitle>
        <div className="flex flex-col gap-2">
          <Link href="/allergens" className="group block rounded-card no-underline">
            <Card lift className="flex items-center gap-3 p-3 transition-colors group-hover:border-peach">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-lilac-soft">
                <Pip mood="happy" size={40} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-[17px] font-bold text-cocoa">Allergen map</p>
                <p className="text-[13px] text-cocoa-soft">
                  {cleared} cleared · {watching ? `${watching} watching` : reacted ? `${reacted} reacted` : `${toGo} to go`}
                </p>
              </div>
              <ChevronRight className="h-5 w-5 text-cocoa-faint transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Card>
          </Link>

          <button
            type="button"
            onClick={() => setSummaryOpen(true)}
            className="group block w-full rounded-card text-left no-underline"
          >
            <Card lift className="flex items-center gap-3 p-3 transition-colors group-hover:border-peach">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sky-soft">
                <Printer className="h-5 w-5 text-sky-deep" aria-hidden />
              </div>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-display text-[17px] font-bold text-cocoa">
                  Pediatrician summary
                  <Sticker tone="butter" rotate={-3}>
                    Pro
                  </Sticker>
                </p>
                <p className="text-[13px] text-cocoa-soft">Everything from the last 14 days, ready to print</p>
              </div>
              <ChevronRight className="h-5 w-5 text-cocoa-faint transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Card>
          </button>
        </div>
      </section>

      <DaySheet
        open={day !== null}
        onClose={() => setDay(null)}
        date={day}
        onEdit={(log) => {
          const date = log.date;
          setDay(null);
          setMeal({ date, slot: log.mealSlot, editing: log });
        }}
        onAdd={(slot) => day && addMeal(day, slot)}
      />
      <AddMealSheet
        open={meal !== null}
        onClose={() => setMeal(null)}
        date={meal?.date ?? today}
        initialSlot={meal?.slot ?? "extra"}
        editing={meal?.editing ?? null}
      />
      <VerdictSheet group={verdict} onClose={() => setVerdict(null)} />
      <PaywallSheet
        open={paywall.open}
        feature={paywall.feature}
        onClose={() => setPaywall({ open: false, feature: "" })}
      />
      <PediatricianSheet open={summaryOpen} onClose={() => setSummaryOpen(false)} />
    </div>
  );
}
