"use client";

import { BasketIcon, CheckIcon, CopyIcon, PlusIcon } from "@phosphor-icons/react";
import { Button, Dish, Section, SectionHeader } from "@/components/ds";
import type { WeekShoppingSection } from "@/lib/domain/week";
import { CheckRow } from "./check-row";

function shortName(name: string): string {
  return name.split(/[,(]/)[0].trim();
}

/**
 * The week's consolidated shopping list in store order. Every row is a
 * checkbox (ticks persist for the week); weekday tags show which days need
 * it. Copy sends the whole list as text; "Add all to pantry" stocks it.
 */
export function ShoppingList({
  sections,
  checked,
  onToggle,
  onCopy,
  copied,
  onAddAll,
  planned,
  showDays,
  className,
}: {
  sections: WeekShoppingSection[];
  checked: string[];
  onToggle: (foodId: string) => void;
  onCopy: () => void;
  copied: boolean;
  onAddAll: () => void;
  /** Any day of the week is planned (decides the empty copy). */
  planned: boolean;
  /** Weekday tags only mean something when more than one day is planned. */
  showDays: boolean;
  className?: string;
}) {
  const total = sections.reduce((n, s) => n + s.items.length, 0);
  const done = sections.reduce((n, s) => n + s.items.filter((it) => checked.includes(it.foodId)).length, 0);

  return (
    <Section aria-labelledby="week-shopping" className={className}>
      <SectionHeader
        id="week-shopping"
        title="Shopping list"
        description={total === 0 ? undefined : done === 0 ? total + " items for the week" : done + " of " + total + " in the cart"}
      />
      {total === 0 ? (
        <div className="flex items-center gap-3 rounded-panel bg-sunken px-4 py-4">
          <BasketIcon size={22} aria-hidden className="shrink-0 text-fg-subtle" />
          <p className="t-callout text-fg-muted">
            {planned ? "You have everything for the week already." : "The list fills in as the week is planned."}
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-4">
            {sections.map((s) => (
              <div key={s.name}>
                <h3 className="t-footnote mb-1.5 px-1 font-semibold text-fg-subtle">{s.name}</h3>
                <ul aria-label={s.name} className="divide-y divide-hairline overflow-hidden rounded-panel bg-surface shadow-raised">
                  {s.items.map((it) => {
                    const on = checked.includes(it.foodId);
                    return (
                      <CheckRow
                        key={it.foodId}
                        checked={on}
                        onToggle={() => onToggle(it.foodId)}
                        label={it.name}
                        leading={<Dish foodId={it.foodId} size={40} tone="neutral" />}
                        title={shortName(it.name)}
                        trailing={
                          showDays ? <span className="t-footnote tabular text-fg-subtle" title={"Needed on " + it.days.join(", ")}>
                            {it.days.length === 7 ? "Every day" : it.days.join(" ")}
                          </span> : undefined
                        }
                      />
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              block
              icon={copied ? <CheckIcon size={18} weight="bold" aria-hidden /> : <CopyIcon size={18} weight="bold" aria-hidden />}
              onClick={onCopy}
            >
              {copied ? "Copied" : "Copy list"}
            </Button>
            <Button variant="secondary" block icon={<PlusIcon size={18} weight="bold" aria-hidden />} onClick={onAddAll}>
              Add to pantry
            </Button>
          </div>
        </>
      )}
    </Section>
  );
}
