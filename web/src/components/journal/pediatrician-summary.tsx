"use client";

import { useEffect, useMemo, type ReactNode } from "react";
import { track } from "@/lib/track";
import { PrinterIcon } from "@phosphor-icons/react";
import { useApp } from "@/lib/app-state";
import { pediatricianSummary, localIsoDate } from "@/lib/domain/tracking";
import { ALLERGEN_LABELS, type AllergenGroup } from "@/lib/domain/types";
import { FOODS } from "@/data/foods";
import { formatDateShort, recipeName } from "@/lib/format";
import { Button, Sheet, cn } from "@/components/ds";
import { DISCLAIMER_COPY } from "./reaction-notice";

/** Print-only CSS: everything on the page vanishes except the .print-area document. */
const PRINT_CSS = `@media print {
  body * { visibility: hidden; }
  .print-area, .print-area * { visibility: visible; }
  .print-area { position: absolute; left: 0; top: 0; width: 100%; display: block !important; }
  .print-area table { page-break-inside: avoid; }
}`;

export function PrintStyles() {
  return <style dangerouslySetInnerHTML={{ __html: PRINT_CSS }} />;
}

const label = (g: AllergenGroup) => ALLERGEN_LABELS[g];
const FOOD_NAMES = new Map(FOODS.map((f) => [f.id, f.name] as const));
const STATUS_WORD: Record<string, string> = { observing: "Watching", cleared: "Cleared", reacted: "Reacted" };

/**
 * The printable feeding record for the pediatrician (PRD FR-12): baby,
 * avoided groups, the exposure board with dates, every logged reaction,
 * and the last 14 days at a glance. Free for everyone.
 */
export function PediatricianDocument({ generatedOn, printMode = false }: { generatedOn: string; printMode?: boolean }) {
  const { state } = useApp();
  const summary = useMemo(
    () => (state.profile ? pediatricianSummary(state.profile, state.exposures, state.logs, state.history) : null),
    [state.profile, state.exposures, state.logs, state.history],
  );
  if (!summary) return null;

  return (
    <article className={cn("print-area text-fg", printMode && "hidden print:block")} aria-label="Pediatrician summary">
      <header className="border-b border-hairline-strong pb-3">
        <p className="t-footnote text-fg-muted">TinyTable feeding summary, generated {formatDateShort(generatedOn)}</p>
        <h3 className="t-headline mt-1 text-fg">
          {summary.baby.name} · {summary.baby.ageMonths} months · {summary.baby.stage}
        </h3>
      </header>

      <DocSection title="Avoids">
        <p className="t-callout">{summary.avoided.length === 0 ? "No groups on the avoid list." : summary.avoided.map(label).join(", ")}</p>
      </DocSection>

      <DocSection title="Allergen exposure board">
        {summary.exposures.length === 0 ? (
          <p className="t-callout text-fg-muted">No allergens introduced yet.</p>
        ) : (
          <div className="-mx-1 overflow-x-auto px-1">
            <table className="t-footnote mt-1 w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-hairline-strong text-fg-muted">
                  <th className="py-1.5 pr-2 font-semibold">Group</th>
                  <th className="py-1.5 pr-2 font-semibold">Status</th>
                  <th className="py-1.5 pr-2 font-semibold">First tried</th>
                  <th className="py-1.5 pr-2 font-semibold">Resolved</th>
                  <th className="py-1.5 font-semibold">Note</th>
                </tr>
              </thead>
              <tbody>
                {summary.exposures.map((e) => (
                  <tr key={e.group} className="border-b border-hairline align-top">
                    <td className="py-1.5 pr-2 font-semibold">{label(e.group)}</td>
                    <td className="py-1.5 pr-2">{STATUS_WORD[e.status] ?? e.status}</td>
                    <td className="tabular py-1.5 pr-2">{formatDateShort(e.firstTriedDate)}</td>
                    <td className="tabular py-1.5 pr-2">{e.resolvedAt ? formatDateShort(e.resolvedAt) : "Open"}</td>
                    <td className="py-1.5">{e.note ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DocSection>

      <DocSection title="Reactions logged">
        {summary.recentReactions.length === 0 ? (
          <p className="t-callout text-fg-muted">None.</p>
        ) : (
          <ul className="mt-1 flex flex-col gap-1">
            {summary.recentReactions.map((l) => {
              const foods = l.recipeId ? recipeName(l.recipeId) : l.foodIds.map((id) => FOOD_NAMES.get(id) ?? id).join(", ");
              return (
                <li key={l.id} className="t-callout">
                  <span className="font-semibold">{formatDateShort(l.date)}:</span> {foods}
                  {l.reactionNote ? `. ${l.reactionNote}` : ""}
                </li>
              );
            })}
          </ul>
        )}
      </DocSection>

      <DocSection title="Last 14 days">
        <p className="t-callout tabular">
          {summary.mealsLogged14d} meals logged, {Math.round(summary.lovedRate14d * 100)}% loved
        </p>
      </DocSection>

      <footer className="t-footnote mt-5 border-t border-hairline-strong pt-2.5 text-fg-muted">{DISCLAIMER_COPY}</footer>
    </article>
  );
}

function DocSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-4">
      <h4 className="t-body-strong text-fg">{title}</h4>
      <div className="mt-0.5">{children}</div>
    </section>
  );
}

/** On-screen preview of the document with a Print / Save as PDF button. */
export function PediatricianSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const today = localIsoDate();
  useEffect(() => {
    if (open) track("pediatrician_summary_opened");
  }, [open]);
  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        size="tall"
        title="Pediatrician summary"
        description="Everything from the last 14 days, ready for the checkup"
        footer={
          <div className="flex flex-col gap-2">
            <Button size="lg" block icon={<PrinterIcon size={18} weight="bold" />} onClick={() => {
              track("print", { what: "pediatrician_summary" });
              window.print();
            }}>
              Print or save as PDF
            </Button>
            <Button variant="plain" block onClick={onClose}>
              Close
            </Button>
          </div>
        }
      >
        <div className="rounded-panel bg-surface p-4 ring-1 ring-inset ring-hairline-strong md:p-5">
          <PediatricianDocument generatedOn={today} />
        </div>
      </Sheet>
      {open ? (
        <>
          <PrintStyles />
          <PediatricianDocument generatedOn={today} printMode />
        </>
      ) : null}
    </>
  );
}
