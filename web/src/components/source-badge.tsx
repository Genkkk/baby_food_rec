import type { ReactNode } from "react";

/**
 * Source badges — TinyTable's trust wedge, styled like little book-spine
 * labels you'd trust on a pediatrician's shelf.
 */

const SOURCES = {
  AAP: { label: "AAP", color: "bg-sage-deep text-white", tip: "American Academy of Pediatrics" },
  NHS: { label: "NHS", color: "bg-sky-deep text-white", tip: "NHS Start4Life weaning guidance" },
  FDA: { label: "FDA", color: "bg-rose text-white", tip: "U.S. FDA (Closer to Zero, fish advice)" },
  WHO: { label: "WHO", color: "bg-sky-deep text-white", tip: "World Health Organization" },
  LEAP: { label: "LEAP", color: "bg-peach-deep text-white", tip: "LEAP trial — early peanut introduction" },
  USDA: { label: "USDA", color: "bg-honey-deep text-white", tip: "USDA nutrition data" },
} as const;

export type SourceKey = keyof typeof SOURCES;

export function SourceBadge({ source, className = "" }: { source: SourceKey; className?: string }) {
  const s = SOURCES[source];
  return (
    <span
      title={s.tip}
      className={
        "inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-extrabold tracking-wider " +
        s.color +
        " " +
        className
      }
    >
      {s.label}
    </span>
  );
}

export function SourceLine({ children, sources }: { children: ReactNode; sources: SourceKey[] }) {
  return (
    <p className="text-xs leading-relaxed text-ink-soft">
      {children}{" "}
      <span className="inline-flex gap-1 align-middle">
        {sources.map((s) => (
          <SourceBadge key={s} source={s} />
        ))}
      </span>
    </p>
  );
}
