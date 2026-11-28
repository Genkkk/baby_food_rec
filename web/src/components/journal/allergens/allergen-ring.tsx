"use client";

import { motion } from "motion/react";
import type { GroupState } from "@/lib/domain/allergens";
import { cn } from "@/components/ds";
import { shortAllergenLabel, statusWords } from "./allergen-grid";

/** Segment colour per status: brand cleared, warn observing, danger reacted, quiet otherwise. */
const SEGMENT: Record<GroupState["status"], string> = {
  cleared: "text-brand",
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
export function AllergenRing({ states, size = 148, stroke = 14 }: { states: GroupState[]; size?: number; stroke?: number }) {
  const cleared = states.filter((s) => s.status === "cleared").length;
  const c = size / 2;
  const r = (size - stroke) / 2;
  const step = 360 / states.length;
  // Gap between arcs in degrees, widened by the round caps.
  const gap = 6 + (stroke / (2 * Math.PI * r)) * 360;

  return (
    <div
      role="img"
      aria-label={`${cleared} of 9 allergen groups cleared. ${states.map((s) => `${shortAllergenLabel(s.group)}: ${statusWords(s)}`).join(", ")}`}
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
        <span className="tabular font-heading text-[44px] font-semibold leading-none tracking-tight text-fg">{cleared}</span>
        <span className="t-footnote mt-1 text-fg-subtle">of 9 cleared</span>
      </div>
    </div>
  );
}
