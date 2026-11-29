/**
 * Time budget (TT-26): the weeknight cooking-time preference. "Any" (the
 * default) clears it; 10/20/40 minutes filters what the planner picks for
 * lunch and dinner. Settings shows it as a "Cooking time" row in the food
 * rules group (TimeBudgetControl inside a sheet); TimeBudgetPicker is the
 * standalone group kept for other surfaces.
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

/** Row value: "Any" or "Up to 20 min". */
export function timeBudgetLabel(min: number | undefined): string {
  return min === 10 || min === 20 || min === 40 ? "Up to " + min + " min" : "Any";
}

/** The segmented control alone (writes the profile and tracks the change). */
export function TimeBudgetControl() {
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
    <Segmented<BudgetValue>
      options={BUDGETS.map(({ value: v, label }) => ({ value: v, label }))}
      value={value}
      onChange={choose}
      label="Weeknight time budget"
    />
  );
}

export function TimeBudgetPicker() {
  const app = useApp();
  if (!app.hydrated || !app.state.profile) return null;
  return (
    <GroupSection title="Cooking time" footer="Set it once. Busy weeks get quick lunches and dinners without you asking.">
      <li className="px-4 py-3.5">
        <p className="t-body-strong text-fg">Weeknight time budget</p>
        <p className="t-footnote mb-3 mt-0.5 text-fg-muted">Lunch and dinner pick recipes that fit.</p>
        <TimeBudgetControl />
      </li>
    </GroupSection>
  );
}
