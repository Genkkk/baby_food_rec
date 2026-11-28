/**
 * DayArc — the day as a sun arc (spec v4 §2, §6). Breakfast to dinner sit
 * on a curve as four plates; a "now" sun travels along it. The arc behind the
 * sun is drawn solid (the day so far), the rest as a quiet hairline.
 *
 * Nodes are evenly spaced so they stay legible; the sun is placed by
 * piecewise-linear time between the slot midpoints, so it still lands
 * between the right two plates. Tapping a plate jumps to that meal.
 */

"use client";

import { useEffect, useState, type ReactNode } from "react";
import { LogFace } from "@/components/food-art/icons";
import { MealArt } from "@/components/food-art/meal-art";
import { Plate } from "@/components/ui";
import type { SlotState } from "@/lib/domain/tracking";
import { SLOT_ORDER, SLOT_WINDOWS, type LogAmount, type MealSlot } from "@/lib/domain/types";
import { slotLabel } from "@/lib/format";
import { SLOT_TONE } from "./meal-facts";

const W = 360;
const H = 196;
const CX = W / 2;
const CY = 172;
const RX = 152;
const RY = 128;

/** Fraction along the arc (0 = left foot, 1 = right foot) where each plate sits. */
const NODE_F: Record<MealSlot, number> = { breakfast: 0.1, lunch: 0.37, snack: 0.63, dinner: 0.9 };

function mins(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

const DAY_START = 6 * 60;
const DAY_END = 21 * 60;
const ANCHORS: [number, number][] = [
  [DAY_START, 0],
  ...SLOT_ORDER.map((s) => [(mins(SLOT_WINDOWS[s].start) + mins(SLOT_WINDOWS[s].end)) / 2, NODE_F[s]] as [number, number]),
  [DAY_END, 1],
];

/** Minutes since midnight → fraction along the arc. */
export function arcFraction(minutes: number): number {
  if (minutes <= DAY_START) return 0;
  if (minutes >= DAY_END) return 1;
  for (let i = 1; i < ANCHORS.length; i++) {
    const [t1, f1] = ANCHORS[i];
    const [t0, f0] = ANCHORS[i - 1];
    if (minutes <= t1) return f0 + ((minutes - t0) / (t1 - t0)) * (f1 - f0);
  }
  return 1;
}

function point(f: number): { x: number; y: number } {
  const theta = Math.PI * (1 - f);
  return { x: CX + RX * Math.cos(theta), y: CY - RY * Math.sin(theta) };
}

const ARC_D = `M ${CX - RX} ${CY} A ${RX} ${RY} 0 0 1 ${CX + RX} ${CY}`;

export interface DayArcNode {
  slot: MealSlot;
  recipeId: string | null;
  state: SlotState;
  logged: LogAmount | null;
}

export function DayArc({ nodes, children }: { nodes: DayArcNode[]; children?: ReactNode }) {
  // The clock is read after mount so server and client markup agree.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const read = () => {
      const d = new Date();
      setNow(d.getHours() * 60 + d.getMinutes());
    };
    read();
    const t = setInterval(read, 60_000);
    return () => clearInterval(t);
  }, []);

  const f = now == null ? null : arcFraction(now);
  const sun = f == null ? null : point(f);
  const night = now != null && (now >= DAY_END || now < DAY_START);

  return (
    <section aria-label="Today’s meals on the day arc" className="relative mx-auto w-full max-w-[420px]">
      <div className="relative" style={{ aspectRatio: `${W} / ${H}` }}>
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          <defs>
            <radialGradient id="dayarc-glow">
              <stop offset="0%" stopColor="var(--color-butter)" stopOpacity="0.55" />
              <stop offset="100%" stopColor="var(--color-butter)" stopOpacity="0" />
            </radialGradient>
          </defs>
          {/* horizon */}
          <line x1={8} x2={W - 8} y1={CY} y2={CY} stroke="var(--color-line-strong)" strokeWidth={1} />
          {/* the whole day, quiet */}
          <path d={ARC_D} fill="none" stroke="var(--color-line-strong)" strokeWidth={2} strokeLinecap="round" />
          {/* the day so far */}
          {f != null && f > 0 ? (
            <path
              d={ARC_D}
              fill="none"
              stroke="var(--color-butter)"
              strokeWidth={5}
              strokeLinecap="round"
              pathLength={1000}
              strokeDasharray={`${Math.round(f * 1000)} 1000`}
            />
          ) : null}
          {sun && !night ? (
            <g>
              <circle cx={sun.x} cy={sun.y} r={26} fill="url(#dayarc-glow)" />
              <circle cx={sun.x} cy={sun.y} r={9} fill="var(--color-butter)" stroke="var(--color-paper)" strokeWidth={3} />
            </g>
          ) : null}
          {sun && night ? (
            <g transform={`translate(${point(now! >= DAY_END ? 1 : 0).x} ${CY - 22})`}>
              <path d="M6 -9 A 10 10 0 1 0 6 9 A 7.5 7.5 0 1 1 6 -9 Z" fill="var(--color-plum)" />
            </g>
          ) : null}
        </svg>

        {nodes.map((n) => {
          const p = point(NODE_F[n.slot]);
          const next = n.state === "next";
          const done = n.state === "logged";
          return (
            <a
              key={n.slot}
              href={"#meal-" + n.slot}
              className="group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
              style={{ left: `${(p.x / W) * 100}%`, top: `${(p.y / H) * 100}%` }}
              aria-label={
                slotLabel(n.slot) +
                (done ? ", logged" : next ? ", up next" : n.state === "missed" ? ", not logged" : "")
              }
            >
              <span
                className={
                  "relative rounded-full transition-transform duration-200 ease-out group-active:scale-95 " +
                  (next ? "ring-[3px] ring-peach ring-offset-[3px] ring-offset-cream" : "")
                }
              >
                <Plate size={next ? 60 : 52} tone={SLOT_TONE[n.slot]} empty={n.recipeId == null}>
                  {n.recipeId ? <MealArt recipeId={n.recipeId} size={next ? 46 : 40} onPlate /> : null}
                </Plate>
                {done && n.logged ? (
                  <span className="absolute -bottom-1 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-paper shadow-sticker">
                    <LogFace amount={n.logged} size={19} />
                  </span>
                ) : null}
              </span>
              <span
                className={
                  "mt-1 whitespace-nowrap text-[11px] font-bold leading-none " +
                  (next ? "text-peach-deep" : n.state === "missed" ? "text-cocoa-faint" : "text-cocoa-soft")
                }
              >
                {slotLabel(n.slot)}
              </span>
            </a>
          );
        })}

        {children ? (
          <div className="absolute inset-x-0 bottom-0 flex flex-col items-center text-center" style={{ top: "44%" }}>
            {children}
          </div>
        ) : null}
      </div>
    </section>
  );
}
