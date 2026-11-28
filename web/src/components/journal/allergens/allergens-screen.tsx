"use client";

import { useMemo, useState } from "react";
import { useApp } from "@/lib/app-state";
import { awaitingVerdict, nextToIntroduce, orderWithFirst } from "@/lib/domain/allergens";
import type { AllergenGroup } from "@/lib/domain/types";
import { PageTitle, Ring, SectionTitle } from "@/components/ui";
import type { GroupState } from "@/lib/domain/allergens";
import { SourceLine } from "@/components/source-badge";
import { Pip } from "../art";
import { useAllergenActions } from "../use-allergen-actions";
import { PaywallSheet } from "../paywall-sheet";
import { VerdictSheet } from "../verdict-sheet";
import { AllergenGrid, displayGroupStates, shortAllergenLabel, statusWords } from "./allergen-grid";
import { NextUpCard } from "./next-up-card";
import { GroupSheet } from "./group-sheet";
import { SchedulerTimeline } from "./scheduler-timeline";

const RING_COLOR: Record<GroupState["status"], string> = {
  cleared: "var(--color-mint-deep)",
  observing: "var(--color-butter)",
  reacted: "var(--color-berry)",
  untried: "rgba(42,29,23,0.1)",
  avoided: "rgba(42,29,23,0.3)",
};

function LegendRow({ dot, label, value }: { dot: string; label: string; value: number }) {
  return (
    <div className="flex items-center gap-2.5">
      <span aria-hidden className={"h-2.5 w-2.5 shrink-0 rounded-full " + dot} />
      <dt className="min-w-0 flex-1 text-[14px] font-semibold text-cocoa-soft">{label}</dt>
      <dd className="nums font-display text-[19px] font-extrabold leading-none text-cocoa">{value}</dd>
    </div>
  );
}

/**
 * /allergens — the Big-9 map (brief `4.4), v4: a 9-segment ring hero, what
 * needs a decision now (a plum placemat), the 3×3 grid, each group's sheet, and the Pro introduction scheduler.
 */
export function AllergensScreen() {
  const { state, hydrated, isPro, setAllergenOrder } = useApp();
  const { startObserving, markCleared } = useAllergenActions();
  const [selected, setSelected] = useState<AllergenGroup | null>(null);
  const [verdict, setVerdict] = useState<{ group: AllergenGroup; step: "choice" | "reaction" } | null>(null);
  const [paywall, setPaywall] = useState(false);

  const avoid = useMemo(() => state.profile?.allergenAvoid ?? [], [state.profile]);
  const states = useMemo(() => displayGroupStates(state.exposures, avoid), [state.exposures, avoid]);
  const awaiting = useMemo(() => awaitingVerdict(state.exposures), [state.exposures]);
  const observing = state.exposures.filter((e) => e.status === "observing" && !awaiting.some((a) => a.group === e.group));
  const next = nextToIntroduce(state.exposures, avoid, state.allergenOrder);

  if (!hydrated) return null;

  const cleared = states.filter((s) => s.status === "cleared").length;
  const watching = states.filter((s) => s.status === "observing").length;
  const toGo = states.filter((s) => s.status === "untried").length;

  const reacted = states.filter((s) => s.status === "reacted").length;
  const avoided = states.filter((s) => s.status === "avoided").length;

  return (
    <div className="flex flex-col gap-6">
      <PageTitle kicker="The Big 9">
        Allergen map
      </PageTitle>

      <section
        aria-label="Introduction progress"
        className="flex items-center gap-5 rounded-[28px] bg-paper p-5 shadow-card"
      >
        <Ring
          size={164}
          stroke={18}
          gap={9}
          label={`${cleared} of 9 allergen groups cleared`}
          segments={states.map((s) => ({ color: RING_COLOR[s.status], label: `${shortAllergenLabel(s.group)}: ${statusWords(s)}` }))}
        >
          <span className="nums font-display text-[56px] font-extrabold leading-[0.9] tracking-[-0.04em] text-cocoa">
            {cleared}
          </span>
          <span className="mt-1 text-[12px] font-bold text-cocoa-soft">of 9 cleared</span>
        </Ring>
        <dl className="flex min-w-0 flex-1 flex-col gap-2.5">
          <LegendRow dot="bg-mint-deep" label="Cleared" value={cleared} />
          <LegendRow dot="bg-butter" label="Watching" value={watching} />
          {reacted > 0 ? <LegendRow dot="bg-berry" label="Reacted" value={reacted} /> : null}
          {avoided > 0 ? <LegendRow dot="bg-cocoa/30" label="Avoid list" value={avoided} /> : null}
          <LegendRow dot="bg-cocoa/15" label="To go" value={toGo} />
        </dl>
      </section>

      <div className="flex items-start gap-3 rounded-card bg-lilac-soft p-4">
        <Pip mood="thinking" size={40} className="shrink-0" />
        <div className="min-w-0">
          <p className="text-[14px] leading-relaxed text-cocoa" data-testid="allergen-explainer">
            Introduce the Big 9 early and one at a time. Pip watches each first taste for 2 days, then asks how it
            went. CDC suggests waiting 3–5 days before the next new food — Pip schedules that automatically. Then keep
            serving it 2–3 times a week.
          </p>
          <SourceLine sources={["AAP", "CDC", "LEAP", "NHS"]}>Early, gradual introduction is the current guidance.</SourceLine>
        </div>
      </div>

      <NextUpCard
        awaiting={awaiting}
        observing={observing}
        next={next}
        states={states}
        babyName={state.profile?.name ?? ""}
        onClear={(group) => markCleared(group)}
        onVerdict={(group, step) => {
          setSelected(null);
          setVerdict({ group, step });
        }}
        onStart={(group) => startObserving(group)}
        order={state.allergenOrder}
        onReorder={(group) => setAllergenOrder(orderWithFirst(group))}
        onResetOrder={() => setAllergenOrder(null)}
      />

      <section aria-labelledby="big9-heading">
        <SectionTitle kicker="Tap a group for details">
          <span id="big9-heading">All nine groups</span>
        </SectionTitle>
        <AllergenGrid states={states} onSelect={setSelected} />
      </section>

      <SchedulerTimeline
        exposures={state.exposures}
        avoid={avoid}
        isPro={isPro}
        order={state.allergenOrder}
        onUnlock={() => setPaywall(true)}
      />

      <GroupSheet
        group={selected}
        onClose={() => setSelected(null)}
        onReaction={(group) => {
          setSelected(null);
          setVerdict({ group, step: "reaction" });
        }}
      />
      <VerdictSheet group={verdict?.group ?? null} initialStep={verdict?.step ?? "choice"} onClose={() => setVerdict(null)} />
      <PaywallSheet open={paywall} feature="The 14-day allergen scheduler" onClose={() => setPaywall(false)} />
    </div>
  );
}
