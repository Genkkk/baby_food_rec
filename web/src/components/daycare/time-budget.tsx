/**
 * TimeBudgetPicker (TT-26): the Me control for the weeknight time budget.
 * "Any" clears the preference; 10/20/40 minutes filters what the planner
 * picks for dinner and lunch.
 */

"use client";

import { Segmented } from "@/components/ds";
import { GroupSection } from "@/components/profile/settings-row";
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
    <GroupSection title="Cooking time" footer="Set it once. Busy weeks get quick lunches and dinners without you asking.">
      <li className="px-4 py-3.5">
        <p className="t-body-strong text-fg">Weeknight time budget</p>
        <p className="t-footnote mb-3 mt-0.5 text-fg-subtle">Lunch and dinner pick recipes that fit.</p>
        <Segmented<BudgetValue>
          options={BUDGETS.map(({ value: v, label }) => ({ value: v, label }))}
          value={value}
          onChange={choose}
          label="Weeknight time budget"
        />
      </li>
    </GroupSection>
  );
}
