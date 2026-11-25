"use client";

import { GAGGING_VS_CHOKING, LADDER } from "@/lib/domain/ladder";
import { Button, Card, Segmented, Sticker } from "@/components/ui";
import { SourceLine } from "@/components/source-badge";
import { MomentShell } from "./moment-shell";

const OPTIONS = [
  { value: "1", label: "1 · Mash" },
  { value: "2", label: "2 · Pieces" },
  { value: "3", label: "3 · Finger food" },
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
      tone="lilac"
      mood="thinking"
      sticker={<Sticker tone="lilac" rotate={-3}>9 months</Sticker>}
      title="Lumps are a skill, not a preference"
      body={
        <p>
          Around now babies often refuse smooth food — that&apos;s the texture wall, and it&apos;s a phase, not a
          setback. For two weeks Pip goes one rung at a time at lunch and dinner; breakfast stays as it is.
        </p>
      }
      actions={
        <>
          <Button variant="lilac" onClick={() => onPick(1, true)}>
            Keep purées for now
          </Button>
          <Button variant="ghost" onClick={() => onPick(3, false)}>
            Already on finger food
          </Button>
        </>
      }
    >
      <ol className="mt-3 flex flex-col gap-1.5" aria-label="The texture ladder">
        {LADDER.map((r) => (
          <li key={r.step} className="flex items-start gap-3 rounded-2xl border-2 border-white bg-paper/70 p-2.5">
            <span className="nums flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lilac font-display text-[15px] font-extrabold text-cocoa">
              {r.step}
            </span>
            <div className="min-w-0">
              <p className="font-display text-[15px] font-bold leading-tight text-cocoa">
                {r.title} <span className="text-[12px] font-normal text-cocoa-soft">· about {r.days} days</span>
              </p>
              <p className="text-[13px] leading-snug text-cocoa-soft">{r.blurb}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-3">
        <Segmented
          options={OPTIONS}
          value=""
          ariaLabel="Texture step"
          onChange={(v) => onPick(Number(v) as 1 | 2 | 3, false)}
        />
        <p className="mt-1 text-[12px] text-cocoa-soft">Start the ladder — Pip prefers this texture at lunch and dinner.</p>
      </div>

      <Card tone="paper" className="mt-3 p-3">
        <h3 className="font-display text-[15px] font-bold text-cocoa">Gagging vs. choking</h3>
        <p className="mt-1 text-[14px] leading-relaxed text-cocoa">{GAGGING_VS_CHOKING}</p>
        <SourceLine sources={["NHS", "AAP"]}>Know the difference before you start lumps.</SourceLine>
      </Card>
    </MomentShell>
  );
}

