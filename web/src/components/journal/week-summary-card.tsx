import type { WeekSummary } from "@/lib/domain/tracking";
import { ALLERGEN_LABELS } from "@/lib/domain/types";
import { Chip } from "@/components/ui";
import { formatDateShort } from "@/lib/format";

/**
 * "This week" in numbers (v4): one paper surface split by hairlines into
 * four readings, each with a small chart instead of a sentence. Meals
 * logged, how they went (a loved/some/not-today bar), iron-rich days (seven
 * dots) and new allergens tried.
 */
export function WeekSummaryCard({ summary }: { summary: WeekSummary }) {
  const lovedPct = Math.round(summary.lovedRate * 100);
  const total = summary.mealsLogged;
  const share = (n: number) => (total === 0 ? 0 : (n / total) * 100);

  return (
    <section data-testid="week-summary" aria-label="This week in numbers" className="rounded-card bg-paper shadow-card">
      <dl className="grid grid-cols-2">
        <div className="border-b border-r border-line p-4">
          <dt className="kicker text-cocoa-faint">Meals logged</dt>
          <dd className="nums mt-2 font-display text-[34px] font-extrabold leading-none text-cocoa">{String(total)}</dd>
          <dd className="mt-1.5 text-[12px] leading-tight text-cocoa-soft">
            {summary.lovedCount} loved · {summary.noneCount} not today
          </dd>
        </div>

        <div className="border-b border-line p-4">
          <dt className="kicker text-cocoa-faint">Loved</dt>
          <dd className="nums mt-2 font-display text-[34px] font-extrabold leading-none text-cocoa">{lovedPct + "%"}</dd>
          <dd className="mt-2.5">
            <span
              aria-hidden
              className="flex h-2 w-full overflow-hidden rounded-full bg-cream-deep"
            >
              <span className="h-full bg-berry" style={{ width: share(summary.lovedCount) + "%" }} />
              <span className="h-full bg-butter" style={{ width: share(summary.someCount) + "%" }} />
              <span className="h-full bg-sky" style={{ width: share(summary.noneCount) + "%" }} />
            </span>
            <span className="mt-1.5 block text-[12px] leading-tight text-cocoa-soft">{summary.someCount} tried some</span>
          </dd>
        </div>

        <div className="border-r border-line p-4">
          <dt className="kicker text-cocoa-faint">Iron-rich days</dt>
          <dd className="mt-2 flex items-baseline gap-1">
            <span className="nums font-display text-[34px] font-extrabold leading-none text-cocoa">{summary.ironDays}</span>
            <span className="nums text-[13px] font-semibold text-cocoa-faint">of 7</span>
          </dd>
          <dd className="mt-2.5">
            <span role="img" aria-label="Iron-rich days this week" className="flex gap-1">
              {Array.from({ length: 7 }, (_, i) => (
                <span
                  key={i}
                  className={"h-2 flex-1 rounded-full " + (i < summary.ironDays ? "bg-peach" : "bg-cream-deep")}
                />
              ))}
            </span>
          </dd>
        </div>

        <div className="p-4">
          <dt className="kicker text-cocoa-faint">New allergens</dt>
          <dd className="nums mt-2 font-display text-[34px] font-extrabold leading-none text-cocoa">
            {summary.newAllergensThisWeek.length}
          </dd>
          <dd className="mt-2 flex flex-wrap gap-1">
            {summary.newAllergensThisWeek.length === 0 ? (
              <span className="text-[12px] text-cocoa-soft">none yet</span>
            ) : (
              summary.newAllergensThisWeek.map((n) => (
                <Chip key={n.group} tone="lilac" title={formatDateShort(n.date)}>
                  {ALLERGEN_LABELS[n.group]}
                </Chip>
              ))
            )}
          </dd>
        </div>
      </dl>

      {summary.clearedThisWeek.length > 0 ? (
        <p className="flex flex-wrap items-center gap-1.5 border-t border-line px-4 py-3 text-[13px] text-cocoa-soft">
          Cleared this week
          {summary.clearedThisWeek.map((c) => (
            <Chip key={c.group} tone="mint">
              {ALLERGEN_LABELS[c.group]}
            </Chip>
          ))}
        </p>
      ) : null}
    </section>
  );
}
