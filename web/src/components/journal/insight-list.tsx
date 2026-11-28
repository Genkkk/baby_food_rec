"use client";

import type { Insight } from "@/lib/domain/tracking";
import { ALLERGEN_LABELS, type AllergenGroup } from "@/lib/domain/types";
import { FOODS } from "@/data/foods";
import { Badge, Button, Dish, SectionHeader } from "@/components/ds";

const FOOD_NAMES = new Map(FOODS.map((f) => [f.id, f.name.replace(/\s*\([^)]*\)/g, "")] as const));

/**
 * Pip's notes: a short numbered list. Pip speaks once, in the section title;
 * each note is a numeral, a headline and one plain sentence, with the foods
 * it is about. A first taste waiting for its verdict gets the one action.
 */
export function InsightList({ insights, onVerdict }: { insights: Insight[]; onVerdict?: (group: AllergenGroup) => void }) {
  if (insights.length === 0) return null;
  return (
    <section aria-labelledby="pip-notes-heading">
      <SectionHeader id="pip-notes-heading" title="Pip's notes" description="What the logs say about this week" />
      <ol className="divide-y divide-hairline rounded-panel bg-surface px-4 shadow-raised">
        {insights.map((insight, i) => (
          <InsightCard key={insight.kind + i} insight={insight} index={i} onVerdict={onVerdict} />
        ))}
      </ol>
    </section>
  );
}

export function InsightCard({ insight, index = 0, onVerdict }: { insight: Insight; index?: number; onVerdict?: (group: AllergenGroup) => void }) {
  return (
    <li className="flex gap-3.5 py-4" data-kind={insight.kind}>
      <span aria-hidden className="tabular w-6 shrink-0 pt-px font-heading text-[20px] font-semibold leading-6 text-brand">
        {index + 1}
      </span>
      <div className="min-w-0 flex-1">
        <p className="t-body-strong text-fg">{insight.title}</p>
        <p className="t-callout mt-0.5 text-fg-muted">{insight.body}</p>
        {insight.foodIds && insight.foodIds.length > 0 ? (
          <ul className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Foods in this note">
            {insight.foodIds.map((id) => (
              <li key={id} className="t-footnote flex items-center gap-1.5 rounded-full bg-sunken py-0.5 pl-0.5 pr-2.5 font-medium text-fg">
                <Dish foodId={id} size={26} halo={false} />
                {FOOD_NAMES.get(id) ?? id}
              </li>
            ))}
          </ul>
        ) : null}
        {insight.group && insight.kind !== "cleared" ? (
          <div className="mt-2">
            <Badge tone="info">Allergen: {ALLERGEN_LABELS[insight.group]}</Badge>
          </div>
        ) : null}
        {insight.kind === "first_taste" && insight.group && onVerdict ? (
          <div className="mt-3">
            <Button variant="tonal" size="sm" onClick={() => onVerdict(insight.group as AllergenGroup)}>
              Tell Pip how it went
            </Button>
          </div>
        ) : null}
      </div>
    </li>
  );
}
