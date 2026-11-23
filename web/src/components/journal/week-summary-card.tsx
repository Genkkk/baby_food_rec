import type { WeekSummary } from "@/lib/domain/tracking";
import { ALLERGEN_LABELS } from "@/lib/domain/types";
import { Card, CardTitle, Chip, ProgressBar, Sticker } from "@/components/ui";
import { formatDateShort } from "@/lib/format";

/**
 * "This week" — the numbers a tired parent can read at one glance: meals
 * logged, loved %, iron-rich days, new allergens tried, and the streak.
 */
export function WeekSummaryCard({ summary }: { summary: WeekSummary }) {
  const first = summary.days[0];
  const last = summary.days[summary.days.length - 1];
  const range = first && last ? `${formatDateShort(first.date)} – ${formatDateShort(last.date)}` : "";
  const lovedPct = Math.round(summary.lovedRate * 100);

  return (
    <Card tone="paper" className="p-4" data-testid="week-summary">
      <CardTitle sub={range}>This week</CardTitle>
      {summary.streak >= 2 ? (
        <Sticker tone="butter" rotate={-3} className="mt-[-26px] float-right clear-right">
          {summary.streak}-day streak
        </Sticker>
      ) : null}

      <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Meals logged" value={String(summary.mealsLogged)} sub={`${summary.lovedCount} loved · ${summary.noneCount} not today`} />
        <Stat label="Loved" value={lovedPct + "%"} sub={`${summary.someCount} tried some`} />
        <div className="rounded-2xl bg-cream-deep p-3">
          <dt className="text-[12px] font-bold text-cocoa-soft">Iron-rich days</dt>
          <dd className="nums mt-0.5 font-display text-[24px] font-extrabold leading-none text-cocoa">
            {summary.ironDays} <span className="text-[14px] text-cocoa-faint">of 7</span>
          </dd>
          <div className="mt-2">
            <ProgressBar value={summary.ironDays / 7} tone="peach" label="Iron-rich days this week" />
          </div>
        </div>
        <div className="rounded-2xl bg-cream-deep p-3">
          <dt className="text-[12px] font-bold text-cocoa-soft">New allergens tried</dt>
          <dd className="nums mt-0.5 font-display text-[24px] font-extrabold leading-none text-cocoa">
            {summary.newAllergensThisWeek.length}
          </dd>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {summary.newAllergensThisWeek.length === 0 ? (
              <span className="text-[12px] text-cocoa-faint">none yet</span>
            ) : (
              summary.newAllergensThisWeek.map((n) => (
                <Chip key={n.group} tone="lilac" title={formatDateShort(n.date)}>
                  {ALLERGEN_LABELS[n.group]}
                </Chip>
              ))
            )}
          </div>
        </div>
      </dl>

      {summary.clearedThisWeek.length > 0 ? (
        <p className="mt-3 flex flex-wrap items-center gap-1.5 text-[13px] text-cocoa-soft">
          Cleared this week:
          {summary.clearedThisWeek.map((c) => (
            <Chip key={c.group} tone="mint">
              {ALLERGEN_LABELS[c.group]}
            </Chip>
          ))}
        </p>
      ) : null}
    </Card>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-cream-deep p-3">
      <dt className="text-[12px] font-bold text-cocoa-soft">{label}</dt>
      <dd className="nums mt-0.5 font-display text-[24px] font-extrabold leading-none text-cocoa">{value}</dd>
      {sub ? <dd className="mt-1 text-[12px] leading-tight text-cocoa-faint">{sub}</dd> : null}
    </div>
  );
}
