"use client";

/**
 * Free vs Pro comparison (brief §5.1/§9). Safety-carrying rows are marked
 * "Included" on both sides: the engine never takes a day off.
 * v4: a tidy three-column table, the Pro column on an ink field.
 */

const ROWS: ReadonlyArray<readonly [string, string, string]> = [
  ["Daily meal plan", "1 fresh plan a day", "Unlimited plans, swaps & regenerations"],
  ["Recipe library", "Whole library", "Whole library"],
  ["Meal tracker & reactions", "Included", "Included"],
  ["“Can baby eat X?” lookups", "Included", "Included"],
  ["Pantry planner", "Browse foods", "Plan from what's in the house"],
  ["Allergen scheduler", "Map & tracking", "14-day introduction timeline"],
  ["Pediatrician summary", "—", "Printable for checkups"],
  ["Favourites", "—", "Save & revisit recipes"],
];

function Cell({ value, pro }: { value: string; pro?: boolean }) {
  if (value === "Included") {
    return (
      <span className="inline-flex items-center gap-1.5">
        <span
          aria-hidden
          className={"flex h-5 w-5 items-center justify-center rounded-full " + (pro ? "bg-mint text-ink" : "bg-mint-soft text-mint-deep")}
        >
          <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3.5 8.5l3 3 6-7" />
          </svg>
        </span>
        <span className="sr-only">Included</span>
      </span>
    );
  }
  if (value === "—") {
    return (
      <>
        <span aria-hidden className="text-cocoa-faint">
          ·
        </span>
        <span className="sr-only">Not included</span>
      </>
    );
  }
  return <>{value}</>;
}

export function PricingTable() {
  return (
    <div className="relative overflow-hidden rounded-card bg-paper shadow-card">
      <table className="relative w-full border-collapse text-left">
        <thead>
          <tr>
            <th scope="col" className="w-[36%] px-4 pb-3 pt-4 font-display text-[13px] font-bold text-cocoa-faint">
              <span className="sr-only">Feature</span>
            </th>
            <th scope="col" className="w-[26%] px-2 pb-3 pt-4 font-display text-[15px] font-bold text-cocoa">
              Free
            </th>
            <th scope="col" className="w-[38%] bg-ink px-4 pb-3 pt-4 font-display text-[15px] font-bold text-cream">
              Pro
            </th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map(([feature, free, pro]) => (
            <tr key={feature} className="border-t border-line">
              <th scope="row" className="px-4 py-3 align-top text-[14px] font-semibold leading-snug text-cocoa">
                {feature}
              </th>
              <td className="px-2 py-3 align-top text-[13px] leading-snug text-cocoa-soft">
                <Cell value={free} />
              </td>
              <td className="border-t border-white/10 bg-ink px-4 py-3 align-top text-[13px] font-semibold leading-snug text-cream">
                <Cell value={pro} pro />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="relative border-t border-line bg-mint-soft px-4 py-3.5 text-[13px] font-semibold leading-relaxed text-mint-deep">
        Safety is never paywalled. Every recipe on every plan is screened against the same pediatric rules.
      </p>
    </div>
  );
}
