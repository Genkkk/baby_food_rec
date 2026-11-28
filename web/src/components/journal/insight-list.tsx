"use client";

import type { Insight, InsightTone } from "@/lib/domain/tracking";
import { ALLERGEN_LABELS, type AllergenGroup } from "@/lib/domain/types";
import { FOODS } from "@/data/foods";
import { Button } from "@/components/ui";
import { Pip, FoodArt } from "./art";

const FOOD_NAMES = new Map(FOODS.map((f) => [f.id, f.name.replace(/\s*\([^)]*\)/g, "")] as const));

/** The numeral takes the note's tone (deep shade, so it reads on oat). */
const NUMERAL: Record<InsightTone, string> = {
  butter: "text-butter-deep",
  peach: "text-peach",
  mint: "text-mint-deep",
  berry: "text-berry",
  sky: "text-sky-deep",
  lilac: "text-lilac-deep",
};

/**
 * Pip's notes (v4): an editorial, numbered list. Pip speaks once, in the
 * header; each note is a numeral, a headline and one plain sentence, with
 * the foods it is about. A pending first taste gets the "tell Pip" action.
 */
export function InsightList({ insights, onVerdict }: { insights: Insight[]; onVerdict?: (group: AllergenGroup) => void }) {
  if (insights.length === 0) return null;
  return (
    <section aria-labelledby="pip-notes-heading">
      <div className="mb-1 mt-2 flex items-end justify-between gap-3">
        <div>
          <p className="kicker text-cocoa-faint">From the week</p>
          <h2 id="pip-notes-heading" className="font-display text-[22px] font-bold leading-tight text-cocoa">
            Pip&apos;s notes
          </h2>
        </div>
        <Pip mood={insights[0].mood} size={44} />
      </div>
      <ol className="divide-y divide-line">
        {insights.map((insight, i) => (
          <InsightCard key={insight.kind + i} insight={insight} index={i} onVerdict={onVerdict} />
        ))}
      </ol>
    </section>
  );
}

export function InsightCard({
  insight,
  index = 0,
  onVerdict,
}: {
  insight: Insight;
  index?: number;
  onVerdict?: (group: AllergenGroup) => void;
}) {
  return (
    <li className="flex gap-4 py-4" data-kind={insight.kind}>
      <span
        aria-hidden
        className={"nums w-9 shrink-0 pt-0.5 font-display text-[28px] font-extrabold leading-none tracking-[-0.03em] " + NUMERAL[insight.tone]}
      >
        {String(index + 1).padStart(2, "0")}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-display text-[18px] font-bold leading-snug tracking-[-0.01em] text-cocoa">{insight.title}</p>
        <p className="mt-1 text-[14px] leading-relaxed text-cocoa-soft">{insight.body}</p>
        {insight.foodIds && insight.foodIds.length > 0 ? (
          <ul className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Foods in this note">
            {insight.foodIds.map((id) => (
              <li
                key={id}
                className="flex items-center gap-1.5 rounded-full bg-paper py-0.5 pl-0.5 pr-2.5 text-[12px] font-bold text-cocoa shadow-card"
              >
                <FoodArt id={id} size={26} />
                {FOOD_NAMES.get(id) ?? id}
              </li>
            ))}
          </ul>
        ) : null}
        {insight.group && insight.kind !== "cleared" ? (
          <p className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-bold text-lilac-deep">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-lilac-deep" />
            Allergen: {ALLERGEN_LABELS[insight.group]}
          </p>
        ) : null}
        {insight.kind === "first_taste" && insight.group && onVerdict ? (
          <div className="mt-3">
            <Button
              variant={insight.title.startsWith("How") ? "ink" : "secondary"}
              onClick={() => onVerdict(insight.group as AllergenGroup)}
            >
              Tell Pip how it went
            </Button>
          </div>
        ) : null}
      </div>
    </li>
  );
}
