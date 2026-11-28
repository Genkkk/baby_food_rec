"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Plus, Printer } from "lucide-react";
import { useApp } from "@/lib/app-state";
import { displayGroupStates } from "./allergens/allergen-grid";
import { buildInsights, localIsoDate, weekSummary } from "@/lib/domain/tracking";
import type { AllergenGroup, LogSlot, MealLog } from "@/lib/domain/types";
import { formatDateShort } from "@/lib/format";
import { Button, Chip, Group, PageTitle, Ring, SectionTitle } from "@/components/ui";
import type { GroupState } from "@/lib/domain/allergens";
import { WeekStrip } from "./week-strip";
import { WeekSummaryCard } from "./week-summary-card";
import { JournalHero, TastingPassport, foodsTried } from "./journal-hero";
import { RewardStickers } from "./reward-stickers";
import { LearnedCard } from "./learned-card";
import { InsightList } from "./insight-list";
import { AddMealSheet } from "./add-meal-sheet";
import { DaySheet, defaultSlotFor } from "./day-sheet";
import { VerdictSheet } from "./verdict-sheet";
import { PaywallSheet } from "./paywall-sheet";
import { PediatricianSheet } from "./pediatrician-summary";
import { Pip } from "./art";

const RING_COLOR: Record<GroupState["status"], string> = {
  cleared: "var(--color-mint-deep)",
  observing: "var(--color-butter)",
  reacted: "var(--color-berry)",
  untried: "rgba(42,29,23,0.12)",
  avoided: "rgba(42,29,23,0.3)",
};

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

  const tried = useMemo(() => foodsTried(state.logs), [state.logs]);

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
    <div className="flex flex-col gap-6">
      <PageTitle
        kicker={
          <>
            <span className="nums">{range}</span>
            {state.profile ? ` · ${state.profile.name}` : ""}
          </>
        }
        action={
          <Button variant="ink" onClick={() => addMeal(today)} icon={<Plus strokeWidth={2.6} />}>
            Add a meal
          </Button>
        }
      >
        Journal
      </PageTitle>

      <JournalHero tried={tried.length} summary={summary} babyName={state.profile?.name} />

      <section aria-labelledby="week-heading" className="flex flex-col gap-4">
        <div className="mt-2 flex items-end justify-between gap-3">
          <div>
            <p className="kicker text-cocoa-faint">Tap a plate to log or edit</p>
            <h2 id="week-heading" className="font-display text-[22px] font-bold leading-tight text-cocoa">
              The week, plate by plate
            </h2>
          </div>
        </div>
        <WeekStrip days={summary.days} selectedDate={day} onSelect={openDay} />
        <WeekSummaryCard summary={summary} />
      </section>

      {summary.mealsLogged === 0 && !todayLogged ? (
        <div className="flex items-center gap-4 rounded-card bg-cream-deep/70 p-4">
          <Pip mood="thinking" size={52} />
          <div className="min-w-0 flex-1">
            <p className="font-display text-[18px] font-bold leading-tight text-cocoa">Nothing logged this week</p>
            <p className="mt-1 text-[13px] leading-snug text-cocoa-soft">
              Tap a face on Today after a meal, or add one here. Pip learns what works from what you log.
            </p>
            <Button variant="primary" size="sm" className="mt-3 h-11" onClick={() => addMeal(today)}>
              Add a meal
            </Button>
          </div>
        </div>
      ) : null}

      <TastingPassport tried={tried} birthDate={state.profile?.birthDate} />

      <InsightList insights={insights} onVerdict={setVerdict} />

      <LearnedCard />

      <RewardStickers />

      <section aria-labelledby="more-heading">
        <SectionTitle>
          <span id="more-heading">More</span>
        </SectionTitle>
        <Group>
          <Link href="/allergens" className="group flex min-h-[72px] items-center gap-3.5 px-4 py-3 no-underline hover:bg-cream/60">
            <Ring size={44} stroke={5} gap={10} segments={allergenStates.map((s) => ({ color: RING_COLOR[s.status] }))}>
              <span className="nums font-display text-[14px] font-extrabold text-cocoa">{cleared}</span>
            </Ring>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[17px] font-bold text-cocoa">Allergen map</p>
              <p className="text-[13px] text-cocoa-soft">
                {cleared} cleared · {watching ? `${watching} watching` : reacted ? `${reacted} reacted` : `${toGo} to go`}
              </p>
            </div>
            <ChevronRight className="h-5 w-5 text-cocoa-faint transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>

          <button
            type="button"
            onClick={() => setSummaryOpen(true)}
            className="group flex min-h-[72px] w-full items-center gap-3.5 px-4 py-3 text-left hover:bg-cream/60"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sky-soft">
              <Printer className="h-5 w-5 text-sky-deep" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2 font-display text-[17px] font-bold text-cocoa">
                Pediatrician summary
                <Chip tone="butter">Pro</Chip>
              </span>
              <span className="block text-[13px] text-cocoa-soft">Everything from the last 14 days, ready to print</span>
            </span>
            <ChevronRight className="h-5 w-5 text-cocoa-faint transition-transform group-hover:translate-x-0.5" aria-hidden />
          </button>
        </Group>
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
