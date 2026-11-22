import type { ReactNode } from "react";

/**
 * Source badges — the trust wedge, restyled as HUD chips.
 */

const SOURCES = {
  AAP: { label: "AAP", color: "text-mint border-mint/40 bg-mint/10", tip: "American Academy of Pediatrics" },
  NHS: { label: "NHS", color: "text-sky-300 border-sky-300/40 bg-sky-300/10", tip: "NHS Start4Life weaning guidance" },
  FDA: { label: "FDA", color: "text-berry border-berry/40 bg-berry/10", tip: "U.S. FDA (Closer to Zero, fish advice)" },
  WHO: { label: "WHO", color: "text-sky-300 border-sky-300/40 bg-sky-300/10", tip: "World Health Organization" },
  LEAP: { label: "LEAP", color: "text-apricot border-apricot/40 bg-apricot/10", tip: "LEAP trial — early peanut introduction" },
  USDA: { label: "USDA", color: "text-lime border-lime/40 bg-lime/10", tip: "USDA nutrition data" },
} as const;

export type SourceKey = keyof typeof SOURCES;

export function SourceBadge({ source, className = "" }: { source: SourceKey; className?: string }) {
  const s = SOURCES[source];
  return (
    <span
      title={s.tip}
      className={"hud inline-flex items-center rounded border px-1.5 py-0.5 " + s.color + " " + className}
    >
      {s.label}
    </span>
  );
}

export function SourceLine({ children, sources }: { children: ReactNode; sources: SourceKey[] }) {
  return (
    <p className="text-xs leading-relaxed text-text-low">
      {children}{" "}
      <span className="inline-flex gap-1 align-middle">
        {sources.map((s) => (
          <SourceBadge key={s} source={s} />
        ))}
      </span>
    </p>
  );
}
