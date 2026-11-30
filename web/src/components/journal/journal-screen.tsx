"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ListChecksIcon, PlusIcon, PrinterIcon } from "@phosphor-icons/react";
import { useApp } from "@/lib/app-state";
import { track } from "@/lib/track";
import { buildInsights, localIsoDate, weekSummary } from "@/lib/domain/tracking";
import type { AllergenGroup, LogSlot, MealLog } from "@/lib/domain/types";
import { formatDateShort } from "@/lib/format";
import { Button, List, ListItem, Panel, Ring, SectionHeader } from "@/components/ds";
import { displayGroupStates, shortAllergenLabel } from "./allergens/allergen-grid";
import { nextToIntroduce } from "@/lib/domain/allergens";
import { ProgressHeader, ProgressSkeleton } from "./progress-header";
import { WeekStrip } from "./week-strip";
import { WeekSummaryCard } from "./week-summary-card";
import { JournalHero, JournalWelcome, TastingPassport, foodsTried } from "./journal-hero";
import { RewardStickers } from "./reward-stickers";
import { LearnedCard } from "./learned-card";
import { InsightList } from "./insight-list";
import { AddMealSheet } from "./add-meal-sheet";
import { DaySheet, defaultSlotFor } from "./day-sheet";
import { VerdictSheet } from "./verdict-sheet";
import { PediatricianSheet } from "./pediatrician-summary";

/**
 * Progress, Meals view (/journal): "how has eating been going?" One hero
 * number (foods tried) with the streak, the week strip with this week's
 * numbers and the one primary action (add a meal), notes from the logs,
 * what the planner learned, the foods-tried collection, streak stickers, and the
 * pediatrician summary. Everything reads from useApp().
 */
export function JournalScreen() {
  const { state, hydrated } = useApp();
  const [day, setDay] = useState<string | null>(null);
  const [meal, setMeal] = useState<{ date: string; slot: LogSlot; editing: MealLog | null } | null>(null);
  const [verdict, setVerdict] = useState<AllergenGroup | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(false);
  // Sheets keep showing their last content while they animate out.
  const lastDay = useRef<string | null>(null);
  const lastMeal = useRef<typeof meal>(null);
  if (day) lastDay.current = day;
  if (meal) lastMeal.current = meal;

  // /journal?print=1 (graduation card, pediatrician one-pager): open the
  // summary and send it to the print dialog once.
  useEffect(() => {
    if (typeof window === "undefined" || !hydrated) return;
    if (new URLSearchParams(window.location.search).get("print") !== "1") return;
    setSummaryOpen(true);
    const t = window.setTimeout(() => {
      track("print", { what: "pediatrician_summary", auto: true });
      window.print();
    }, 400);
    window.history.replaceState(null, "", "/journal");
    return () => window.clearTimeout(t);
  }, [hydrated]);

  const summary = useMemo(() => weekSummary(state.logs, state.plan, state.exposures), [state.logs, state.plan, state.exposures]);
  const insights = useMemo(
    () => buildInsights(state.logs, state.exposures, state.history, undefined, state.plan),
    [state.logs, state.exposures, state.history, state.plan],
  );
  const allergenStates = useMemo(
    () => displayGroupStates(state.exposures, state.profile?.allergenAvoid ?? []),
    [state.exposures, state.profile],
  );
  const tried = useMemo(() => foodsTried(state.logs), [state.logs]);

  if (!hydrated) return <ProgressSkeleton />;

  const today = localIsoDate();
  const first = summary.days[0];
  const last = summary.days[summary.days.length - 1];
  const range = first && last ? `${formatDateShort(first.date)} to ${formatDateShort(last.date)}` : "";
  const cleared = allergenStates.filter((s) => s.status === "cleared").length;
  const watching = allergenStates.filter((s) => s.status === "observing").length;
  const next = nextToIntroduce(state.exposures, state.profile?.allergenAvoid ?? [], state.allergenOrder);
  const watchingGroup = allergenStates.find((s) => s.status === "observing")?.group;
  const todayLogged = state.logs.some((l) => l.date === today);
  const name = state.profile?.name;
  const fresh = state.logs.length === 0;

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
    <div>
      <ProgressHeader view="meals" overline={!fresh && name ? `${name}'s meals` : undefined} />

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)] lg:gap-10">
        <div className="flex min-w-0 flex-col gap-8">
          {fresh ? (
            <JournalWelcome babyName={name} birthDate={state.profile?.birthDate} onAdd={() => addMeal(today)} />
          ) : (
            <JournalHero tried={tried.length} summary={summary} babyName={name} />
          )}

          <section aria-labelledby="week-heading">
            <SectionHeader id="week-heading" title="This week" description={range || undefined} />
            <Panel padded={false} className="p-2 sm:p-3">
              <WeekStrip days={summary.days} selectedDate={day} onSelect={openDay} />
              {summary.mealsLogged > 0 ? (
                <WeekSummaryCard summary={summary} className="mt-4 border-t border-hairline px-1 pt-4 sm:px-0" />
              ) : null}
            </Panel>

            {!fresh && summary.mealsLogged === 0 && !todayLogged ? (
              <Panel tone="sunken" className="mt-3">
                <p className="t-body-strong text-fg">Nothing logged this week</p>
                <p className="t-callout mt-1 text-fg-muted">
                  Log from Today right after a meal, or add one here. Plans adapt to what you log.
                </p>
              </Panel>
            ) : null}

            {fresh ? null : (
              <Button size="lg" block className="mt-4 md:w-auto" icon={<PlusIcon size={18} weight="bold" />} onClick={() => addMeal(today)}>
                Add a meal
              </Button>
            )}
          </section>

        </div>

        <div className="flex min-w-0 flex-col gap-8">
          <InsightList insights={insights} onVerdict={setVerdict} />

          <LearnedCard />

          <TastingPassport tried={tried} birthDate={state.profile?.birthDate} />

          <RewardStickers streak={summary.streak} />

          <section aria-labelledby="more-heading">
            <SectionHeader id="more-heading" title="More" />
            <List>
              <ListItem
                href="/allergens"
                leading={
                  cleared > 0 ? (
                    <Ring value={cleared / 9} size={40} stroke={4} barClass="text-ok" label={`${cleared} of 9 allergen groups cleared`}>
                      <span className="tabular text-[13px] font-semibold text-fg">{cleared}</span>
                    </Ring>
                  ) : (
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-sunken text-fg-muted">
                      <ListChecksIcon size={20} />
                    </span>
                  )
                }
                title="Allergens"
                subtitle={
                  watching && watchingGroup
                    ? `Watching ${shortAllergenLabel(watchingGroup).toLowerCase()}${cleared ? `, ${cleared} cleared` : ""}`
                    : next
                      ? `${shortAllergenLabel(next)} is next${cleared ? `, ${cleared} cleared` : ""}`
                      : "Every group started"
                }
              />
              <ListItem
                onClick={() => setSummaryOpen(true)}
                leading={
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-sunken text-fg-muted">
                    <PrinterIcon size={20} />
                  </span>
                }
                title="Pediatrician summary"
                subtitle="Last 14 days, ready to print"
              />
            </List>
          </section>
        </div>
      </div>

      <DaySheet
        open={day !== null}
        onClose={() => setDay(null)}
        date={day ?? lastDay.current}
        onEdit={(log) => {
          setDay(null);
          setMeal({ date: log.date, slot: log.mealSlot, editing: log });
        }}
        onAdd={(slot) => day && addMeal(day, slot)}
      />
      <AddMealSheet
        open={meal !== null}
        onClose={() => setMeal(null)}
        date={(meal ?? lastMeal.current)?.date ?? today}
        initialSlot={(meal ?? lastMeal.current)?.slot ?? "extra"}
        editing={(meal ?? lastMeal.current)?.editing ?? null}
      />
      <VerdictSheet group={verdict} onClose={() => setVerdict(null)} />
      <PediatricianSheet open={summaryOpen} onClose={() => setSummaryOpen(false)} />
    </div>
  );
}
