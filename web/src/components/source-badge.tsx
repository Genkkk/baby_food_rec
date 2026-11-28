"use client";

import type { ReactNode } from "react";
import { track } from "@/lib/track";

/**
 * Source badges — compact, quiet, consistent. Each badge is a link to the
 * body of guidance the parent can check (PRD FR-04 AC2). Sentence case,
 * no tracking beyond a first-party counter. Safety strings stay verbatim
 * next to these badges; the badges never reword them.
 */

const SOURCES = {
  AAP: { label: "AAP", tip: "American Academy of Pediatrics", color: "bg-peach-soft text-peach-deep", href: "https://www.healthychildren.org/English/ages-stages/baby/feeding-nutrition/Pages/default.aspx" },
  NHS: { label: "NHS", tip: "NHS Start4Life weaning guidance", color: "bg-sky-soft text-sky-deep", href: "https://www.nhs.uk/start-for-life/baby/recipes-and-meal-ideas/" },
  FDA: { label: "FDA", tip: "U.S. FDA: Closer to Zero, fish advice", color: "bg-berry-soft text-berry-deep", href: "https://www.fda.gov/food/environmental-contaminants-food/closer-zero" },
  WHO: { label: "WHO", tip: "World Health Organization", color: "bg-sky-soft text-sky-deep", href: "https://www.who.int/news-room/fact-sheets/detail/infant-and-young-child-feeding" },
  LEAP: { label: "LEAP", tip: "LEAP trial: early peanut introduction", color: "bg-butter-soft text-butter-deep", href: "https://www.nejm.org/doi/full/10.1056/NEJMoa1414850" },
  CDC: { label: "CDC", tip: "U.S. CDC: infant nutrition and starting solids", color: "bg-mint-soft text-mint-deep", href: "https://www.cdc.gov/infant-toddler-nutrition/foods-and-drinks/when-to-introduce-solid-foods.html" },
  USDA: { label: "USDA", tip: "USDA nutrition data", color: "bg-cream-deep text-cocoa-soft", href: "https://fdc.nal.usda.gov/" },
} as const;

export type SourceKey = keyof typeof SOURCES;

export function SourceBadge({ source, className = "" }: { source: SourceKey; className?: string }) {
  const s = SOURCES[source];
  return (
    <a
      href={s.href}
      target="_blank"
      rel="noopener noreferrer"
      title={s.tip + " (opens in a new tab)"}
      aria-label={s.tip + " (opens in a new tab)"}
      onClick={() => track("badge_tap", { source })}
      className={
        // 44px hit area around a quiet 24px pill: the anchor is the target,
        // the inner span is the visual; negative margins keep line height.
        "group/badge -my-2.5 inline-flex min-h-11 min-w-11 items-center justify-center px-0.5 align-middle no-underline " +
        className
      }
    >
      <span
        className={
          "inline-flex min-h-6 items-center rounded-full px-2 py-0.5 text-[11px] font-bold tracking-wide transition-transform duration-150 ease-out group-hover/badge:scale-105 " +
          s.color
        }
      >
        {s.label}
      </span>
    </a>
  );
}

export function SourceLine({ children, sources }: { children: ReactNode; sources: SourceKey[] }) {
  return (
    <p className="text-[13px] leading-relaxed text-cocoa-soft">
      {children}{" "}
      <span className="inline-flex gap-1 align-middle">
        {sources.map((s) => (
          <SourceBadge key={s} source={s} />
        ))}
      </span>
    </p>
  );
}
