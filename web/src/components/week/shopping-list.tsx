"use client";

import { BasketIcon, CheckIcon, CopyIcon, PlusIcon } from "@phosphor-icons/react";
import { Badge, Button, Dish, cn } from "@/components/ds";
import type { WeekShoppingItem, WeekShoppingSection } from "@/lib/domain/week";
import { CheckRow } from "./check-row";

/** One visible row. Combined spice entries split into one row per thing to buy. */
interface Row {
  key: string;
  foodId: string;
  name: string;
  count: number;
}

function shortName(name: string): string {
  return name.split(/[,(]/)[0].trim();
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * "Mild paprika / cumin" is two jars, so it becomes two rows (the second
 * keyed "<foodId>#2" so each ticks on its own). Other "A / B" names are
 * alternatives ("Peach / nectarine") and read "Peach or nectarine".
 */
export function rowsFor(it: WeekShoppingItem): Row[] {
  const name = shortName(it.name);
  if (!name.includes(" / ")) return [{ key: it.foodId, foodId: it.foodId, name, count: it.count }];
  const parts = name.split(" / ").map((p) => capitalize(p.trim()));
  if (it.category === "herb_spice") {
    return parts.map((p, i) => ({ key: i === 0 ? it.foodId : it.foodId + "#" + (i + 1), foodId: it.foodId, name: p, count: it.count }));
  }
  return [{ key: it.foodId, foodId: it.foodId, name: parts[0] + " or " + parts.slice(1).join(" or ").toLowerCase(), count: it.count }];
}

/**
 * The week's consolidated shopping list in store order. Every row is a
 * full-width checkbox (ticks persist for the week, sage when done) with one
 * "used N×" chip when an ingredient comes back on several days. Phone: a
 * normal section. Desktop: a pinned panel with its own header, a scrolling
 * body and the two actions docked at the bottom.
 */
export function ShoppingList({
  sections,
  checked,
  onToggle,
  onCopy,
  copied,
  onAddAll,
  planned,
  className,
}: {
  sections: WeekShoppingSection[];
  checked: string[];
  onToggle: (key: string) => void;
  onCopy: () => void;
  copied: boolean;
  onAddAll: () => void;
  /** Any day of the week is planned (decides the empty copy). */
  planned: boolean;
  /** @deprecated day tags were replaced by the count chip; ignored. */
  showDays?: boolean;
  className?: string;
}) {
  const grouped = sections.map((s) => ({ name: s.name, rows: s.items.flatMap(rowsFor) }));
  const total = grouped.reduce((n, s) => n + s.rows.length, 0);
  const done = grouped.reduce((n, s) => n + s.rows.filter((r) => checked.includes(r.key)).length, 0);

  return (
    <section
      aria-labelledby="week-shopping"
      className={cn(
        "mt-8 md:mt-10",
        "lg:flex lg:max-h-[calc(100dvh-3rem)] lg:flex-col lg:overflow-hidden lg:rounded-panel lg:bg-surface lg:shadow-raised",
        className,
      )}
    >
      <header className="mb-3 flex items-end justify-between gap-3 lg:mb-0 lg:border-b lg:border-hairline lg:px-5 lg:pb-3 lg:pt-4">
        <div className="min-w-0">
          <h2 id="week-shopping" className="t-headline text-fg">
            Shopping list
          </h2>
          {total > 0 ? (
            <p className="t-footnote tabular mt-0.5 text-fg-subtle" aria-live="polite">
              {done === 0 ? total + " items for the week" : done + " of " + total + " in the cart"}
            </p>
          ) : null}
        </div>
        <BasketIcon size={22} aria-hidden className="mb-0.5 hidden shrink-0 text-fg-subtle lg:block" />
      </header>

      {total === 0 ? (
        <div className="flex items-center gap-3 rounded-panel bg-sunken px-4 py-4 lg:m-4">
          <BasketIcon size={22} aria-hidden className="shrink-0 text-fg-subtle" />
          <p className="t-callout text-fg-muted">
            {planned ? "You have everything for the week already." : "The list fills in as the week is planned."}
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-4 lg:min-h-0 lg:flex-1 lg:space-y-3 lg:overflow-y-auto lg:overscroll-contain lg:py-3">
            {grouped.map((s) => (
              <div key={s.name}>
                <h3 className="t-footnote mb-1.5 px-1 font-semibold text-fg-subtle lg:mb-0.5 lg:px-5">{s.name}</h3>
                <ul
                  aria-label={s.name}
                  className="divide-y divide-hairline overflow-hidden rounded-panel bg-surface shadow-raised lg:rounded-none lg:shadow-none"
                >
                  {s.rows.map((row) => (
                    <CheckRow
                      key={row.key}
                      checked={checked.includes(row.key)}
                      onToggle={() => onToggle(row.key)}
                      label={row.name}
                      leading={<Dish foodId={row.foodId} size={40} tone="neutral" />}
                      title={row.name}
                      trailing={
                        row.count > 1 ? (
                          <Badge className="tabular">
                            used {row.count}×
                          </Badge>
                        ) : undefined
                      }
                    />
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 lg:mt-0 lg:border-t lg:border-hairline lg:bg-surface lg:px-4 lg:py-3">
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
    </section>
  );
}
