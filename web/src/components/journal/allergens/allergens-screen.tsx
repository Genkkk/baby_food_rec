"use client";

import { useMemo, useState } from "react";
import { useApp } from "@/lib/app-state";
import { awaitingVerdict, nextToIntroduce, orderWithFirst, type GroupState } from "@/lib/domain/allergens";
import type { AllergenGroup } from "@/lib/domain/types";
import { Panel, SectionHeader, cn, useToast } from "@/components/ds";
import { CheckedAgainst } from "@/components/safety/checked-against";
import { ProgressHeader, ProgressSkeleton } from "../progress-header";
import { useAllergenActions } from "../use-allergen-actions";
import { VerdictSheet } from "../verdict-sheet";
import { AllergenGrid, displayGroupStates, shortAllergenLabel } from "./allergen-grid";
import { AllergenRing } from "./allergen-ring";
import { NextUpCard } from "./next-up-card";
import { GroupSheet } from "./group-sheet";
import { SchedulerTimeline } from "./scheduler-timeline";

const DOT: Record<GroupState["status"], string> = {
  cleared: "bg-ok",
  observing: "bg-warn",
  reacted: "bg-danger",
  avoided: "bg-fg/30",
  untried: "bg-fg/10",
};

function LegendRow({ status, label, value }: { status: GroupState["status"]; label: string; value: number }) {
  return (
    <div className="flex items-center gap-2.5">
      <span aria-hidden className={cn("h-2.5 w-2.5 shrink-0 rounded-full", DOT[status])} />
      <dt className="t-callout min-w-0 flex-1 text-fg-muted">{label}</dt>
      <dd className="tabular font-heading text-[18px] font-semibold leading-none text-fg">{value}</dd>
    </div>
  );
}

/**
 * Progress, Allergens view (/allergens): the Big-9 ring as the hero
 * (cleared, observing, untried), what needs a decision now, the 3×3 map
 * with each group's sheet, and the 14-day introduction plan.
 */
export function AllergensScreen() {
  const { state, hydrated, setAllergenOrder } = useApp();
  const toast = useToast();
  const { startObserving, markCleared } = useAllergenActions();
  const [selected, setSelected] = useState<AllergenGroup | null>(null);
  const [verdict, setVerdict] = useState<{ group: AllergenGroup; step: "choice" | "reaction" } | null>(null);

  const avoid = useMemo(() => state.profile?.allergenAvoid ?? [], [state.profile]);
  const states = useMemo(() => displayGroupStates(state.exposures, avoid), [state.exposures, avoid]);
  const awaiting = useMemo(() => awaitingVerdict(state.exposures), [state.exposures]);
  const observing = state.exposures.filter((e) => e.status === "observing" && !awaiting.some((a) => a.group === e.group));
  const next = nextToIntroduce(state.exposures, avoid, state.allergenOrder);

  if (!hydrated) return <ProgressSkeleton />;

  const count = (s: GroupState["status"]) => states.filter((x) => x.status === s).length;
  const cleared = count("cleared");
  const watching = count("observing");
  const toGo = count("untried");
  const reacted = count("reacted");
  const avoided = count("avoided");

  return (
    <div>
      <ProgressHeader view="allergens" overline="The Big 9" />

      <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:gap-10">
        <div className="flex min-w-0 flex-col gap-8">

          <NextUpCard
            awaiting={awaiting}
            observing={observing}
            next={next}
            states={states}
            babyName={state.profile?.name ?? ""}
            onClear={(group) => {
              markCleared(group);
              toast.show({ message: `${shortAllergenLabel(group)} cleared. Keep it in rotation.` });
            }}
            onVerdict={(group, step) => {
              setSelected(null);
              setVerdict({ group, step });
            }}
            onStart={(group) => {
              startObserving(group);
              toast.show({ message: `${shortAllergenLabel(group)} started. Watching for 2 days.` });
            }}
            order={state.allergenOrder}
            onReorder={(group) => setAllergenOrder(orderWithFirst(group))}
            onResetOrder={() => setAllergenOrder(null)}
          />

          <Panel as="section" aria-label="Introduction progress" className="p-5 md:p-6">
            <div className="flex items-center gap-5">
              <AllergenRing states={states} next={next} />
              <dl className="flex min-w-0 flex-1 flex-col gap-3">
                {cleared > 0 ? <LegendRow status="cleared" label="Cleared" value={cleared} /> : null}
                {watching > 0 ? <LegendRow status="observing" label="Watching" value={watching} /> : null}
                {reacted > 0 ? <LegendRow status="reacted" label="Reacted" value={reacted} /> : null}
                {avoided > 0 ? <LegendRow status="avoided" label="Avoid list" value={avoided} /> : null}
                {toGo > 0 ? <LegendRow status="untried" label="To try" value={toGo} /> : null}
              </dl>
            </div>
            <div className="mt-5 border-t border-hairline pt-4">
              <p className="t-callout text-fg-muted" data-testid="allergen-explainer">
                Introduce the Big 9 early and one at a time. Each first taste is watched for 2 days, then you say how it went. Leave 3 to 5
                days before the next new food; the plan below spaces them for you. Then keep serving each one 2 to 3 times a week.
              </p>
              <CheckedAgainst sources={["AAP", "CDC", "NHS"]} className="mt-2" />
            </div>
          </Panel>
        </div>

        <div className="flex min-w-0 flex-col gap-8">
          <section aria-labelledby="big9-heading">
            <SectionHeader id="big9-heading" title="All nine groups" />
            <AllergenGrid states={states} onSelect={setSelected} />
          </section>

          <SchedulerTimeline exposures={state.exposures} avoid={avoid} order={state.allergenOrder} />
        </div>
      </div>

      <GroupSheet group={selected} onClose={() => setSelected(null)} />
      <VerdictSheet group={verdict?.group ?? null} initialStep={verdict?.step ?? "choice"} onClose={() => setVerdict(null)} />
    </div>
  );
}
