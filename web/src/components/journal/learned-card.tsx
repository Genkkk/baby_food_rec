"use client";

import { useApp } from "@/lib/app-state";
import { foodIndex } from "@/data/foods";
import { localIsoDate } from "@/lib/domain/tracking";
import { formatDateShort } from "@/lib/format";
import { track } from "@/lib/track";
import { Button, Dish, SectionHeader } from "@/components/ds";

/**
 * "Learned from your logs": the visible, undoable learning loop (TT-03). Every
 * preference picked up from the meal logs, with the food and an Undo.
 */
export function LearnedCard({ limit = 5 }: { limit?: number }) {
  const { state, undoLearned } = useApp();
  const entries = (state.learned ?? []).slice(0, limit);
  const today = localIsoDate();
  const nameOf = (id: string) => foodIndex().get(id)?.name.split(/[,(]/)[0].trim() ?? id;

  if (entries.length === 0) return null;

  return (
    <section aria-labelledby="learned-heading" data-testid="learned-card">
      <SectionHeader id="learned-heading" title="Learned from your logs" description="Loved twice: more of it. Refused twice: resting it. Undo anything." />
      <ul className="divide-y divide-hairline overflow-hidden rounded-panel bg-surface shadow-raised">
        {entries.map((e) => (
          <li key={e.id} className="flex min-h-14 items-center gap-3 py-2 pl-3 pr-1.5">
            <Dish foodId={e.foodId} size={40} tone={e.kind === "like" ? "brand" : "neutral"} />
            <p className="t-callout min-w-0 flex-1 text-fg">
              <span className="font-semibold">{nameOf(e.foodId)}</span>{" "}
              {e.kind === "like" ? "is a keeper. More of it in future plans." : "was refused twice. Resting it for a bit."}
              {e.date !== today ? <span className="t-footnote block text-fg-muted">{formatDateShort(e.date)}</span> : null}
            </p>
            <Button
              variant="plain"
              size="sm"
              className="text-brand"
              aria-label={`Undo: ${nameOf(e.foodId)}`}
              onClick={() => {
                track("learned_undo", { kind: e.kind });
                undoLearned(e.id);
              }}
            >
              Undo
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
