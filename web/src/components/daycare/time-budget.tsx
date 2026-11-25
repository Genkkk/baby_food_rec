/**
 * TimeBudgetPicker (TT-26) — the Me-section segmented control for the
 * weeknight time budget. "Any" clears the preference; 10/20/40 minutes
 * filters what the planner picks for dinner and lunch.
 */

"use client";

import { Card, CardTitle, Segmented } from "@/components/ui";
import { useApp } from "@/lib/app-state";
import { track } from "@/lib/track";

type BudgetValue = "any" | "10" | "20" | "40";

const BUDGETS: { value: BudgetValue; label: string; min: 10 | 20 | 40 | undefined }[] = [
  { value: "any", label: "Any", min: undefined },
  { value: "10", label: "10 min", min: 10 },
  { value: "20", label: "20 min", min: 20 },
  { value: "40", label: "40 min", min: 40 },
];

export function TimeBudgetPicker() {
  const app = useApp();
  if (!app.hydrated || !app.state.profile) return null;

  const current = app.state.profile.timeBudget;
  const value: BudgetValue = current === 10 ? "10" : current === 20 ? "20" : current === 40 ? "40" : "any";

  const choose = (v: BudgetValue) => {
    const min = BUDGETS.find((b) => b.value === v)?.min;
    app.updateProfile({ timeBudget: min });
    track("time_budget_set", { min: min ?? 0 });
  };

  return (
    <Card className="p-4">
      <CardTitle sub="Dinner and lunch pick recipes that fit">Weeknight time budget</CardTitle>
      <p className="mt-1.5 text-[13px] leading-relaxed text-cocoa-soft">
        Set it once — busy weeks get quick meals without you asking.
      </p>
      <div className="mt-3">
        <Segmented
          options={BUDGETS.map(({ value: v, label }) => ({ value: v, label }))}
          value={value}
          onChange={choose}
          ariaLabel="Weeknight time budget"
        />
      </div>
    </Card>
  );
}
