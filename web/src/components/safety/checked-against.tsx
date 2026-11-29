"use client";

/**
 * One plain source line per section (simplification plan, 12-simplification-plan.md):
 * the acronym badges collapse to "Checked against AAP and FDA guidance.",
 * each acronym a link to the guidance it names (URLs live in source-badge's
 * SOURCES, the single map). `children` replaces the lead-in words
 * ("Checked against") when a section needs different phrasing, e.g.
 * <CheckedAgainst sources={["WHO", "AAP"]}>Based on</CheckedAgainst>.
 *
 * Client component because SOURCES lives in a client module (badge taps are
 * tracked there); it renders fine inside server pages.
 */

import type { ReactNode } from "react";
import { cn } from "@/components/ds/cn";
import { SOURCES, type SourceKey } from "@/components/source-badge";
import { track } from "@/lib/track";

/** One canonical order everywhere, so a line never reads "FDA and AAP" here and "AAP and FDA" there. */
export const SOURCE_ORDER: readonly SourceKey[] = ["AAP", "CDC", "FDA", "NHS", "WHO", "LEAP", "USDA"];

/**
 * Narrow any list of source codes (e.g. from the lookup engine) to known keys,
 * de-duplicated and sorted in SOURCE_ORDER.
 */
export function knownSources(keys: readonly string[]): SourceKey[] {
  const set = new Set(keys);
  const ordered = SOURCE_ORDER.filter((k) => set.has(k));
  // Any future key not yet in SOURCE_ORDER goes last, in the order given.
  const extra = keys.filter((k, i): k is SourceKey => k in SOURCES && !SOURCE_ORDER.includes(k as SourceKey) && keys.indexOf(k) === i);
  return [...ordered, ...extra];
}

export function CheckedAgainst({
  sources,
  children,
  className,
}: {
  sources: SourceKey[];
  /** Lead-in words; defaults to "Checked against". */
  children?: ReactNode;
  className?: string;
}) {
  const list = knownSources(sources);
  if (list.length === 0) return null;
  return (
    <p className={cn("t-footnote text-fg-muted", className)}>
      {children ?? "Checked against"}{" "}
      {list.map((s, i) => (
        <span key={s}>
          {i > 0 ? (i === list.length - 1 ? " and " : ", ") : null}
          <a
            href={SOURCES[s].href}
            target="_blank"
            rel="noopener noreferrer"
            title={SOURCES[s].tip + " (opens in a new tab)"}
            aria-label={s + ": " + SOURCES[s].tip + " (opens in a new tab)"}
            onClick={() => track("badge_tap", { source: s })}
            className="-mx-1 -my-3 inline-block min-w-11 py-[13px] text-center font-semibold text-fg underline decoration-hairline-strong underline-offset-2 hover:decoration-current"
          >
            {s}
          </a>
        </span>
      ))}{" "}
      guidance.
    </p>
  );
}
