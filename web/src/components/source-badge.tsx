import type { ReactNode } from "react";

/**
 * Source badges: compact, quiet, and consistent. Each badge names a body of
 * guidance the parent can check. Sentence case, no tracking.
 */ const SOURCES = { AAP: { label: "AAP", color: "bg-clay-soft text-clay", tip: "American Academy of Pediatrics" }, NHS: { label: "NHS", color: "bg-sky-soft text-sky", tip: "NHS Start4Life weaning guidance" }, FDA: { label: "FDA", color: "bg-berry-soft text-berry", tip: "U.S. FDA: Closer to Zero, fish advice" }, WHO: { label: "WHO", color: "bg-sky-soft text-sky", tip: "World Health Organization" }, LEAP: { label: "LEAP", color: "bg-amber-soft text-amber-deep", tip: "LEAP trial: early peanut introduction" }, USDA: { label: "USDA", color: "bg-bg-subtle text-ink-soft", tip: "USDA nutrition data" },
} as const; export type SourceKey = keyof typeof SOURCES; export function SourceBadge({ source, className = "" }: { source: SourceKey; className?: string }) { const s = SOURCES[source]; return (
    <span title={s.tip} className={"inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-semibold " + s.color + " " + className}
    >
      {s.label} </span>
  );
} export function SourceLine({ children, sources }: { children: ReactNode; sources: SourceKey[] }) { return (
    <p className="text-[13px] leading-relaxed text-ink-soft">
      {children}{" "}
      <span className="inline-flex gap-1 align-middle">
        {sources.map((s) => (
          <SourceBadge key={s} source={s} />
        ))} </span> </p>
  );
}
