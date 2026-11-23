"use client";

/**
 * Free vs Pro comparison (brief §5.1/§9). Safety-carrying rows are marked
 * "Included" on both sides — the engine never takes a day off.
 */

import { Card } from "@/components/ui/card";
import { Sticker } from "@/components/ui/chip";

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

export function PricingTable() {
  return (
    <Card className="overflow-hidden">
      <div className="grid grid-cols-[1.15fr_0.95fr_1.2fr] gap-x-2 border-b-2 border-line bg-cream-deep px-4 py-3">
        <span className="font-display text-[13px] font-bold text-cocoa-soft">Feature</span>
        <span className="font-display text-[13px] font-bold text-cocoa-soft">Free</span>
        <span className="flex items-center gap-1.5">
          <Sticker tone="lilac">Pro</Sticker>
        </span>
      </div>
      <ul>
        {ROWS.map(([feature, free, pro]) => (
          <li
            key={feature}
            className="grid grid-cols-[1.15fr_0.95fr_1.2fr] gap-x-2 border-b-2 border-line px-4 py-3 last:border-b-0"
          >
            <span className="text-[13px] font-bold leading-snug text-cocoa">{feature}</span>
            <span className="text-[13px] leading-snug text-cocoa-soft">{free}</span>
            <span className="text-[13px] font-bold leading-snug text-cocoa">{pro}</span>
          </li>
        ))}
      </ul>
      <p className="border-t-2 border-line bg-cream px-4 py-3 text-[12px] leading-relaxed text-cocoa-faint">
        Safety is never paywalled — every recipe on every plan is screened against the same
        pediatric rules.
      </p>
    </Card>
  );
}
