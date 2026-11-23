import type { ReactNode } from "react";

/**
 * Source badges — compact, quiet, consistent. Each badge names a body of
 * guidance the parent can check. Sentence case, no tracking, no rewording:
 * safety strings stay verbatim next to these badges.
 */

const SOURCES = {
  AAP: { label: "AAP", tip: "American Academy of Pediatrics", color: "bg-peach-soft text-peach-deep" },
  NHS: { label: "NHS", tip: "NHS Start4Life weaning guidance", color: "bg-sky-soft text-sky-deep" },
  FDA: { label: "FDA", tip: "U.S. FDA: Closer to Zero, fish advice", color: "bg-berry-soft text-berry-deep" },
  WHO: { label: "WHO", tip: "World Health Organization", color: "bg-sky-soft text-sky-deep" },
  LEAP: { label: "LEAP", tip: "LEAP trial: early peanut introduction", color: "bg-butter-soft text-butter-deep" },
  USDA: { label: "USDA", tip: "USDA nutrition data", color: "bg-cream-deep text-cocoa-soft" },
} as const;

export type SourceKey = keyof typeof SOURCES;

export function SourceBadge({ source, className = "" }: { source: SourceKey; className?: string }) {
  const s = SOURCES[source];
  return (
    <span
      title={s.tip}
      className={"inline-flex items-center rounded-full px-1.5 py-0.5 text-[11px] font-bold " + s.color + " " + className}
    >
      {s.label}
    </span>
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
