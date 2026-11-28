"use client";

import { useMemo } from "react";
import { Printer } from "lucide-react";
import { useApp } from "@/lib/app-state";
import { pediatricianSummary, localIsoDate } from "@/lib/domain/tracking";
import { ALLERGEN_LABELS, type AllergenGroup } from "@/lib/domain/types";
import { formatDateShort, recipeName } from "@/lib/format";
import { Button, Card, Sheet } from "@/components/ui";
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

/**
 * The printable feeding record for the pediatrician (Pro, brief `4.3 /
 * PRD FR-12): baby, avoided groups, the exposure board with dates, every
 * logged reaction, and the last 14 days at a glance.
 */
export function PediatricianDocument({ generatedOn, printMode = false }: { generatedOn: string; printMode?: boolean }) {
  const { state } = useApp();
  const summary = useMemo(
    () =>
      state.profile
        ? pediatricianSummary(state.profile, state.exposures, state.logs, state.history)
        : null,
    [state.profile, state.exposures, state.logs, state.history],
  );
  if (!summary) return null;

  return (
    <article className={`print-area ${printMode ? "hidden print:block" : ""}`} aria-label="Pediatrician summary">
      <header className="border-b border-line-strong pb-3">
        <p className="text-[12px] font-bold uppercase tracking-widest text-cocoa-faint">TinyTable · feeding summary</p>
        <h2 className="mt-1 font-display text-[24px] font-extrabold leading-tight text-cocoa">
          {summary.baby.name} · {summary.baby.ageMonths} months · {summary.baby.stage}
        </h2>
        <p className="text-[12px] text-cocoa-soft">Generated {formatDateShort(generatedOn)}</p>
      </header>

      <section className="mt-3">
        <h3 className="font-display text-[17px] font-bold text-cocoa">Avoids</h3>
        <p className="text-[14px] text-cocoa">
          {summary.avoided.length === 0 ? "No groups on the avoid list." : summary.avoided.map(label).join(", ")}
        </p>
      </section>

      <section className="mt-3">
        <h3 className="font-display text-[17px] font-bold text-cocoa">Allergen exposure board</h3>
        {summary.exposures.length === 0 ? (
          <p className="text-[14px] text-cocoa-soft">No allergens introduced yet.</p>
        ) : (
          <table className="mt-1.5 w-full border-collapse text-left text-[13px] text-cocoa">
            <thead>
              <tr className="border-b border-line-strong text-[12px] uppercase tracking-wide text-cocoa-soft">
                <th className="py-1 pr-2 font-bold">Group</th>
                <th className="py-1 pr-2 font-bold">Status</th>
                <th className="py-1 pr-2 font-bold">First tried</th>
                <th className="py-1 pr-2 font-bold">Resolved</th>
                <th className="py-1 font-bold">Note</th>
              </tr>
            </thead>
            <tbody>
              {summary.exposures.map((e) => (
                <tr key={e.group} className="border-b border-line align-top">
                  <td className="py-1 pr-2 font-bold">{label(e.group)}</td>
                  <td className="py-1 pr-2 capitalize">{e.status}</td>
                  <td className="py-1 pr-2">{formatDateShort(e.firstTriedDate)}</td>
                  <td className="py-1 pr-2">{e.resolvedAt ? formatDateShort(e.resolvedAt) : "—"}</td>
                  <td className="py-1">{e.note ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="mt-3">
        <h3 className="font-display text-[17px] font-bold text-cocoa">Reactions logged</h3>
        {summary.recentReactions.length === 0 ? (
          <p className="text-[14px] text-cocoa-soft">None.</p>
        ) : (
          <ul className="mt-1 flex flex-col gap-1">
            {summary.recentReactions.map((l) => {
              const foods = l.recipeId ? recipeName(l.recipeId) : l.foodIds.map((id) => id).join(", ");
              return (
                <li key={l.id} className="text-[14px] leading-snug text-cocoa">
                  <span className="font-bold">{formatDateShort(l.date)}</span> — {foods}
                  {l.reactionNote ? ` · ${l.reactionNote}` : ""}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="mt-3">
        <h3 className="font-display text-[17px] font-bold text-cocoa">Last 14 days</h3>
        <p className="text-[14px] text-cocoa">
          {summary.mealsLogged14d} meals logged · {Math.round(summary.lovedRate14d * 100)}% loved
        </p>
      </section>

      <footer className="mt-4 border-t border-line-strong pt-2 text-[12px] leading-relaxed text-cocoa-soft">
        {DISCLAIMER_COPY}
      </footer>
    </article>
  );
}

/** On-screen preview of the document with a Print / Save as PDF button. */
export function PediatricianSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const today = localIsoDate();
  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title="Pediatrician summary"
        footer={
          <div className="flex flex-col gap-2">
            <Button variant="primary" full icon={<Printer />} onClick={() => window.print()}>
              Print or save as PDF
            </Button>
            <Button variant="ghost" full onClick={onClose}>
              Close
            </Button>
          </div>
        }
      >
        <Card tone="paper" className="p-5">
          <PediatricianDocument generatedOn={today} />
        </Card>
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
