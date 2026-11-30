"use client";

import { motion } from "motion/react";
import type { GroupState } from "@/lib/domain/allergens";
import type { AllergenGroup } from "@/lib/domain/types";
import { cn } from "@/components/ds";
import { shortAllergenLabel, statusWords } from "./allergen-grid";

/** Segment colour per status: sage cleared, warn observing, danger reacted, quiet otherwise. */
const SEGMENT: Record<GroupState["status"], string> = {
  cleared: "text-ok",
  observing: "text-warn",
  reacted: "text-danger",
  untried: "text-fg/10",
  avoided: "text-fg/30",
};

function polar(c: number, r: number, deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: c + r * Math.cos(rad), y: c + r * Math.sin(rad) };
}

/**
 * The Big-9 ring: nine arcs, one per group, coloured by status, with the
 * cleared count in the middle. The arcs draw in once (feedback on load,
 * then still). Its accessible name is the summary; the grid below carries
 * the per-group detail.
 */
export function AllergenRing({ states, next = null, size = 148, stroke = 14 }: { states: GroupState[]; next?: AllergenGroup | null; size?: number; stroke?: number }) {
  const cleared = states.filter((s) => s.status === "cleared").length;
  const c = size / 2;
  const r = (size - stroke) / 2;
  const step = 360 / states.length;
  // Gap between arcs in degrees, widened by the round caps.
  const gap = 6 + (stroke / (2 * Math.PI * r)) * 360;

  return (
    <div
      role="img"
      aria-label={`${cleared > 0 ? `${cleared} of 9 allergen groups cleared` : next ? `${shortAllergenLabel(next)} is next` : "All groups started"}. ${states.map((s) => `${shortAllergenLabel(s.group)}: ${statusWords(s)}`).join(", ")}`}
      className="relative shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        {states.map((s, i) => {
          const a = polar(c, r, i * step + gap / 2);
          const b = polar(c, r, (i + 1) * step - gap / 2);
          return (
            <motion.path
              key={s.group}
              d={`M ${a.x} ${a.y} A ${r} ${r} 0 0 1 ${b.x} ${b.y}`}
              fill="none"
              stroke="currentColor"
              strokeWidth={stroke}
              strokeLinecap="round"
              className={cn(SEGMENT[s.status], "transition-colors duration-300")}
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ type: "spring", stiffness: 140, damping: 26, delay: i * 0.03 }}
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {cleared > 0 ? (
          <>
            <span className="tabular font-heading text-[44px] font-semibold leading-none tracking-tight text-fg">{cleared}</span>
            <span className="t-footnote mt-1 text-fg-muted">cleared</span>
          </>
        ) : next ? (
          <>
            <span className="font-heading text-[20px] font-semibold leading-tight text-fg">{shortAllergenLabel(next)}</span>
            <span className="t-footnote text-fg-muted">is next</span>
          </>
        ) : (
          <span className="t-footnote px-4 text-center text-fg-muted">All started</span>
        )}
      </div>
    </div>
  );
}
