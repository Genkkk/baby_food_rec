/**
 * DayTimeline: the day in four steps (spec v5 §5 "Today"). Breakfast, lunch,
 * snack and dinner sit on one track; each node shows logged / next / missed
 * at a glance, and the track fills up to "now". Every step is a button that
 * brings that meal into the Up next hero.
 *
 * (File kept as day-arc.tsx for history; v4's sun arc became this timeline.)
 */

"use client";

import { CheckIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { cn } from "@/components/ds";
import type { SlotState } from "@/lib/domain/tracking";
import { SLOT_ORDER, SLOT_WINDOWS, type LogAmount, type MealSlot } from "@/lib/domain/types";
import { slotLabel, slotWindowLabel } from "@/lib/format";
import { LOG_LABELS } from "./log-choices";

function mins(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

const DAY_START = 6 * 60;
const DAY_END = 21 * 60;
/** Node centres across the track (four equal columns). */
const NODE_F: Record<MealSlot, number> = { breakfast: 0.125, lunch: 0.375, snack: 0.625, dinner: 0.875 };
const ANCHORS: [number, number][] = [
  [DAY_START, 0],
  ...SLOT_ORDER.map((s) => [(mins(SLOT_WINDOWS[s].start) + mins(SLOT_WINDOWS[s].end)) / 2, NODE_F[s]] as [number, number]),
  [DAY_END, 1],
];

/**
 * Minutes since midnight -> fraction across the timeline (0 = left edge,
 * 1 = right edge). Piecewise linear between slot midpoints, so "now" always
 * lands between the right two meals.
 */
export function timelineFraction(minutes: number): number {
  if (minutes <= DAY_START) return 0;
  if (minutes >= DAY_END) return 1;
  for (let i = 1; i < ANCHORS.length; i++) {
    const [t1, f1] = ANCHORS[i];
    const [t0, f0] = ANCHORS[i - 1];
    if (minutes <= t1) return f0 + ((minutes - t0) / (t1 - t0)) * (f1 - f0);
  }
  return 1;
}

export interface DayTimelineNode {
  slot: MealSlot;
  recipeId: string | null;
  state: SlotState;
  logged: LogAmount | null;
}

function stateWords(n: DayTimelineNode): string {
  if (n.state === "logged") return n.logged ? "logged, " + LOG_LABELS[n.logged].toLowerCase() : "logged";
  if (n.state === "next") return "up next";
  if (n.state === "missed") return "not logged";
  return "later";
}

export function DayTimeline({
  nodes,
  selected,
  onSelect,
}: {
  nodes: DayTimelineNode[];
  /** The slot currently shown in the hero. */
  selected?: MealSlot | null;
  onSelect?: (slot: MealSlot) => void;
}) {
  // The clock is read after mount so server and client markup agree.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const read = () => {
      const d = new Date();
      setNow(d.getHours() * 60 + d.getMinutes());
    };
    read();
    const t = window.setInterval(read, 60_000);
    return () => window.clearInterval(t);
  }, []);

  const f = now == null ? 0 : timelineFraction(now);
  // The track runs between the first and last node centres.
  const fill = Math.max(0, Math.min(1, (f - NODE_F.breakfast) / (NODE_F.dinner - NODE_F.breakfast)));

  return (
    <section aria-label="Today's meals" className="relative">
      <div aria-hidden className="pointer-events-none absolute inset-x-[12.5%] top-[22px] h-[3px] rounded-full bg-sunken">
        <div
          className="h-full rounded-full bg-brand/35 transition-[width] duration-500 ease-[var(--ease-snappy)]"
          style={{ width: `${fill * 100}%` }}
        />
      </div>
      <ol className="relative grid grid-cols-4">
        {nodes.map((n) => {
          const done = n.state === "logged";
          const next = n.state === "next";
          const missed = n.state === "missed";
          const active = selected === n.slot;
          return (
            <li key={n.slot} className="flex justify-center">
              <button
                type="button"
                onClick={() => onSelect?.(n.slot)}
                aria-pressed={active}
                aria-label={slotLabel(n.slot) + ", " + stateWords(n)}
                className={cn(
                  "group flex min-h-[70px] w-full flex-col items-center gap-1.5 rounded-control px-1 pb-1.5 pt-2 transition-colors duration-150",
                  active ? "bg-surface shadow-raised" : "hover:bg-fg/[0.04]",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-full transition-[background-color,box-shadow,transform] duration-200 ease-[var(--ease-snappy)] group-active:scale-90",
                    done && "bg-brand text-fg-inverse",
                    next && "bg-surface ring-[3px] ring-inset ring-brand",
                    missed && "bg-canvas ring-[1.5px] ring-inset ring-hairline-strong",
                    !done && !next && !missed && "bg-surface ring-[1.5px] ring-inset ring-hairline-strong",
                  )}
                >
                  {done ? <CheckIcon size={15} weight="bold" /> : next ? <span className="h-2.5 w-2.5 rounded-full bg-brand" /> : null}
                </span>
                <span className={cn("t-caption leading-none", next || active ? "text-fg" : missed ? "text-fg-subtle" : "text-fg-muted")}>
                  {slotLabel(n.slot)}
                </span>
                <span className={cn("t-caption tabular font-medium leading-none", next ? "text-brand" : "text-fg-subtle")}>
                  {done && n.logged ? LOG_LABELS[n.logged] : next ? "Next" : missed ? "Not logged" : slotWindowLabel(n.slot)}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
