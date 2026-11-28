import type { ReactNode } from "react";
import type { WeekSummary } from "@/lib/domain/tracking";
import { ALLERGEN_LABELS } from "@/lib/domain/types";
import { formatDateShort } from "@/lib/format";
import { Badge, cn } from "@/components/ds";

/**
 * "This week" in four readings, each with a tiny chart instead of a
 * sentence: meals logged, how they went, iron-rich days, new allergens.
 * Sits directly under the week strip, inside the same surface.
 */
export function WeekSummaryCard({ summary, className }: { summary: WeekSummary; className?: string }) {
  const lovedPct = Math.round(summary.lovedRate * 100);
  const total = summary.mealsLogged;
  const share = (n: number) => (total === 0 ? 0 : (n / total) * 100);

  return (
    <section data-testid="week-summary" aria-label="This week in numbers" className={className}>
      <dl className="grid grid-cols-2 sm:grid-cols-4">
        <Cell label="Meals logged" value={String(total)} edge="border-r border-b sm:border-b-0">
          <dd className="t-caption mt-1.5 text-fg-muted">
            {summary.lovedCount} loved, {summary.noneCount} not today
          </dd>
        </Cell>

        <Cell label="Loved" value={lovedPct + "%"} edge="border-b sm:border-b-0 sm:border-r">
          <dd className="mt-2">
            <span aria-hidden className="flex h-1.5 w-full overflow-hidden rounded-full bg-sunken">
              <span className="h-full bg-brand" style={{ width: share(summary.lovedCount) + "%" }} />
              <span className="h-full bg-brand/40" style={{ width: share(summary.someCount) + "%" }} />
              <span className="h-full bg-fg/20" style={{ width: share(summary.noneCount) + "%" }} />
            </span>
            <span className="t-caption mt-1.5 block text-fg-muted">{summary.someCount} ate some</span>
          </dd>
        </Cell>

        <Cell label="Iron-rich days" value={String(summary.ironDays)} unit="of 7" edge="border-r">
          <dd className="mt-2">
            <span role="img" aria-label={`Iron-rich days this week: ${summary.ironDays} of 7`} className="flex gap-1">
              {Array.from({ length: 7 }, (_, i) => (
                <span key={i} className={cn("h-1.5 flex-1 rounded-full", i < summary.ironDays ? "bg-brand" : "bg-sunken")} />
              ))}
            </span>
          </dd>
        </Cell>

        <Cell label="New allergens" value={String(summary.newAllergensThisWeek.length)}>
          <dd className="mt-1.5 flex flex-wrap gap-1">
            {summary.newAllergensThisWeek.length === 0 ? (
              <span className="t-caption text-fg-muted">None yet</span>
            ) : (
              summary.newAllergensThisWeek.map((n) => (
                <span key={n.group} title={formatDateShort(n.date)}>
                  <Badge tone="info">{ALLERGEN_LABELS[n.group]}</Badge>
                </span>
              ))
            )}
          </dd>
        </Cell>
      </dl>

      {summary.clearedThisWeek.length > 0 ? (
        <p className="t-footnote mt-3 flex flex-wrap items-center gap-1.5 text-fg-muted">
          Cleared this week
          {summary.clearedThisWeek.map((c) => (
            <Badge key={c.group} tone="brand">
              {ALLERGEN_LABELS[c.group]}
            </Badge>
          ))}
        </p>
      ) : null}
    </section>
  );
}

function Cell({ label, value, unit, edge, children }: { label: string; value: string; unit?: string; edge?: string; children?: ReactNode }) {
  return (
    <div className={cn("min-w-0 border-hairline p-3.5", edge)}>
      <dt className="t-footnote text-fg-muted">{label}</dt>
      <dd className="mt-1 flex items-baseline gap-1">
        <span className="tabular font-heading text-[26px] font-semibold leading-none text-fg">{value}</span>
        {unit ? <span className="t-footnote tabular text-fg-muted">{unit}</span> : null}
      </dd>
      {children}
    </div>
  );
}
