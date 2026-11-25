"use client";

import { useMemo, useState } from "react";
import { useApp } from "@/lib/app-state";
import { awaitingVerdict, nextToIntroduce, orderWithFirst } from "@/lib/domain/allergens";
import type { AllergenGroup } from "@/lib/domain/types";
import { Card } from "@/components/ui";
import { SourceLine } from "@/components/source-badge";
import { Pip } from "../art";
import { useAllergenActions } from "../use-allergen-actions";
import { PaywallSheet } from "../paywall-sheet";
import { VerdictSheet } from "../verdict-sheet";
import { AllergenGrid, displayGroupStates } from "./allergen-grid";
import { NextUpCard } from "./next-up-card";
import { GroupSheet } from "./group-sheet";
import { SchedulerTimeline } from "./scheduler-timeline";

/**
 * /allergens — the Big-9 map (brief `4.4): what needs a decision now, the
 * 3×3 sticker grid, each group's sheet, and the Pro introduction scheduler.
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

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="font-display text-[30px] font-extrabold leading-tight tracking-tight text-cocoa">Allergen map</h1>
        <p className="text-[14px] text-cocoa-soft">
          The Big 9 · {cleared} cleared · {watching} watching · {toGo} to go
        </p>
      </header>

      <Card tone="lilac" className="flex items-start gap-3 p-3">
        <div className="shrink-0">
          <Pip mood="thinking" size={44} />
        </div>
        <div className="min-w-0">
          <p className="text-[14px] leading-relaxed text-cocoa" data-testid="allergen-explainer">
            Introduce the Big 9 early and one at a time. Pip watches each first taste for 2 days, then asks how it
            went. CDC suggests waiting 3–5 days before the next new food — Pip schedules that automatically. Then keep
            serving it 2–3 times a week.
          </p>
          <SourceLine sources={["AAP", "CDC", "LEAP", "NHS"]}>Early, gradual introduction is the current guidance.</SourceLine>
        </div>
      </Card>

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

      <AllergenGrid states={states} onSelect={setSelected} />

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
