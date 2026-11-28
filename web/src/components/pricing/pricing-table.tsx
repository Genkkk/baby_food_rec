/**
 * Free vs Pro (brief §5.1/§9). Rows that carry safety are "Included" on both
 * sides: the engine never takes a day off. v5: an inset grouped comparison,
 * one row per feature, with the Pro column quietly tinted.
 */

import { CheckIcon, MinusIcon } from "@phosphor-icons/react/dist/ssr";

type Cell = string | true | false;

export const PRICING_ROWS: ReadonlyArray<readonly [string, Cell, Cell]> = [
  ["Daily meal plan", "1 fresh plan a day", "Unlimited plans, swaps and regenerations"],
  ["Recipe library", "Whole library", "Whole library"],
  ["Meal tracker and reactions", true, true],
  ["\u201cCan my baby eat\u201d lookups", true, true],
  ["Safety screening on every recipe", true, true],
  ["Pantry planner", "Browse foods", "Plan from what's in the house"],
  ["Allergen scheduler", "Map and tracking", "14-day introduction timeline"],
  ["Pediatrician summary", false, "Printable for checkups"],
  ["Favorites", false, "Save and revisit recipes"],
];

function Value({ value, pro }: { value: Cell; pro?: boolean }) {
  if (value === true) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <CheckIcon aria-hidden size={18} weight="bold" className={pro ? "text-brand" : "text-fg-muted"} />
        <span className="sr-only">Included</span>
      </span>
    );
  }
  if (value === false) {
    return (
      <>
        <MinusIcon aria-hidden size={16} weight="bold" className="text-fg-subtle" />
        <span className="sr-only">Not included</span>
      </>
    );
  }
  return <>{value}</>;
}

export function PricingTable() {
  return (
    <div className="overflow-hidden rounded-panel bg-surface shadow-raised">
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">Free and Pro compared</caption>
        <thead>
          <tr className="border-b border-hairline">
            <th scope="col" className="w-[38%] px-4 py-3">
              <span className="sr-only">Feature</span>
            </th>
            <th scope="col" className="t-footnote w-[27%] px-3 py-3 font-semibold text-fg-muted">
              Free
            </th>
            <th scope="col" className="t-footnote w-[35%] bg-brand-soft px-3 py-3 font-semibold text-brand-fg">
              Pro
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-hairline">
          {PRICING_ROWS.map(([feature, free, pro]) => (
            <tr key={feature}>
              <th scope="row" className="t-callout px-4 py-3 align-top font-semibold text-fg">
                {feature}
              </th>
              <td className="t-footnote px-3 py-3 align-top text-fg-muted">
                <Value value={free} />
              </td>
              <td className="t-footnote bg-brand-soft/50 px-3 py-3 align-top font-semibold text-fg">
                <Value value={pro} pro />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
