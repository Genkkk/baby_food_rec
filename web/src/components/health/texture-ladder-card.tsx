"use client";

import { Badge, Button, Callout, Segmented } from "@/components/ds";
import { SourceLine } from "@/components/source-badge";
import { GAGGING_VS_CHOKING, LADDER } from "@/lib/domain/ladder";
import { MomentShell } from "./moment-shell";

type Rung = "1" | "2" | "3";
const OPTIONS: { value: Rung; label: string }[] = [
  { value: "1", label: "Mash" },
  { value: "2", label: "Pieces" },
  { value: "3", label: "Finger food" },
];

/**
 * The 9-month texture wall (TT-22): reassurance first, the gagging-vs-choking
 * rule verbatim, then the two-week ladder. One tap picks the rung; "keep
 * purées" is respected with no shame. The planner only ever prefers.
 */
export function TextureLadderCard({ onPick }: { onPick: (step: 1 | 2 | 3, keptPurées: boolean) => void }) {
  return (
    <MomentShell
      kind="ladder"
      badge={<Badge tone="info">9 months</Badge>}
      title="Lumps are a skill, not a preference"
      body={
        <p>
          Around now babies often refuse smooth food. That&apos;s the texture wall, and it&apos;s a phase, not a setback. For two
          weeks the plan goes one rung at a time at lunch and dinner; breakfast stays as it is.
        </p>
      }
      actions={
        <>
          <Button variant="secondary" onClick={() => onPick(1, true)}>
            Keep purées for now
          </Button>
          <Button variant="plain" onClick={() => onPick(3, false)}>
            Already on finger food
          </Button>
        </>
      }
    >
      <ol className="mt-4 divide-y divide-hairline rounded-control bg-sunken" aria-label="The texture ladder">
        {LADDER.map((r) => (
          <li key={r.step} className="flex items-start gap-3 px-3.5 py-3">
            <span className="t-footnote tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface font-semibold text-fg">
              {r.step}
            </span>
            <div className="min-w-0">
              <p className="t-body-strong text-fg">
                {r.title} <span className="t-footnote font-medium text-fg-subtle">about {r.days} days</span>
              </p>
              <p className="t-footnote text-fg-muted">{r.blurb}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-4">
        <p className="t-footnote mb-2 font-semibold text-fg">Start the ladder at</p>
        <Segmented<Rung | "">
          label="Texture step"
          value=""
          options={OPTIONS}
          onChange={(v) => {
            if (v) onPick(Number(v) as 1 | 2 | 3, false);
          }}
        />
        <p className="t-footnote mt-1.5 text-fg-subtle">Plans prefer this texture at lunch and dinner.</p>
      </div>

      <Callout tone="warn" title="Gagging vs. choking" className="mt-4">
        <p>{GAGGING_VS_CHOKING}</p>
        <div className="mt-1">
          <SourceLine sources={["NHS", "AAP"]}>Know the difference before you start lumps.</SourceLine>
        </div>
      </Callout>
    </MomentShell>
  );
}
