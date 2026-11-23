"use client";

import type { Insight } from "@/lib/domain/tracking";
import { ALLERGEN_LABELS, type AllergenGroup } from "@/lib/domain/types";
import { FOODS } from "@/data/foods";
import { Button, Card, SectionTitle } from "@/components/ui";
import { Pip, FoodArt } from "./art";

const FOOD_NAMES = new Map(FOODS.map((f) => [f.id, f.name]));
const CONFETTI = ["bg-peach", "bg-mint", "bg-sky", "bg-lilac", "bg-butter"];

/**
 * Pip's notes — up to four cards, each with the chick in the mood the
 * domain layer chose, a short plain sentence, and the foods/allergen it is
 * about. A pending first taste gets the "tell Pip" action.
 */
export function InsightList({ insights, onVerdict }: { insights: Insight[]; onVerdict?: (group: AllergenGroup) => void }) {
  if (insights.length === 0) return null;
  return (
    <section aria-labelledby="pip-notes-heading">
      <SectionTitle>
        <span id="pip-notes-heading">Pip&apos;s notes</span>
      </SectionTitle>
      <div className="flex flex-col gap-3">
        {insights.map((insight, i) => (
          <InsightCard key={insight.kind + i} insight={insight} onVerdict={onVerdict} />
        ))}
      </div>
    </section>
  );
}

export function InsightCard({ insight, onVerdict }: { insight: Insight; onVerdict?: (group: AllergenGroup) => void }) {
  const celebrate = insight.kind === "cleared" || insight.kind === "streak";
  return (
    <Card tone={insight.tone} className="relative overflow-hidden p-3" data-kind={insight.kind}>
      {celebrate ? (
        <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 flex justify-around">
          {[0, 1, 2, 3, 4].map((i) => (
            <span
              key={i}
              className={"h-2 w-2 rounded-full animate-confetti " + CONFETTI[i]}
              style={{ animationDelay: i * 60 + "ms" }}
            />
          ))}
        </span>
      ) : null}
      <div className="flex items-start gap-3">
        <div className="shrink-0">
          <Pip mood={insight.mood} size={44} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[17px] font-bold leading-tight tracking-tight text-cocoa">{insight.title}</p>
          <p className="mt-1 text-[14px] leading-relaxed text-cocoa">{insight.body}</p>
          {insight.foodIds && insight.foodIds.length > 0 ? (
            <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Foods in this note">
              {insight.foodIds.map((id) => (
                <li
                  key={id}
                  className="flex items-center gap-1.5 rounded-full border-2 border-white bg-paper/80 py-0.5 pl-0.5 pr-2.5 text-[12px] font-bold text-cocoa-soft shadow-sticker"
                >
                  <FoodArt id={id} size={28} />
                  {FOOD_NAMES.get(id) ?? id}
                </li>
              ))}
            </ul>
          ) : null}
          {insight.group && insight.kind !== "cleared" ? (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-paper/80 px-2.5 py-1 text-[12px] font-bold text-lilac-deep">
              Allergen: {ALLERGEN_LABELS[insight.group]}
            </p>
          ) : null}
          {insight.kind === "first_taste" && insight.group && onVerdict ? (
            <Button
              variant={insight.title.startsWith("How") ? "lilac" : "secondary"}
              size="sm"
              className="mt-2"
              onClick={() => onVerdict(insight.group as AllergenGroup)}
            >
              Tell Pip how it went
            </Button>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
