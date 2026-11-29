"use client";

/**
 * Me: the pediatrician group (free: safety is never paywalled).
 *  - Pediatrician summary: prints a hidden one-pager built from
 *    pediatricianSummary() (pure, @/lib/domain/tracking).
 *  - Allergen order: shows whether a pediatrician's introduction order is in
 *    use (TT-15) and links to the allergen map where it is set.
 */

import { useEffect, useState } from "react";
import { ListNumbersIcon, PrinterIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ds";
import { useApp } from "@/lib/app-state";
import { track } from "@/lib/track";
import { pediatricianSummary, localIsoDate, type PediatricianSummary } from "@/lib/domain/tracking";
import { ALLERGEN_LABELS } from "@/lib/domain/types";
import { formatDateLong, slotLabel } from "@/lib/format";
import { GroupSection, SettingsRow } from "./settings-row";

export function PediatricianCard() {
  const { state, allergenOrder } = useApp();
  const [printing, setPrinting] = useState(false);
  const profile = state.profile;

  useEffect(() => {
    if (!printing) return;
    const after = () => setPrinting(false);
    window.addEventListener("afterprint", after);
    window.print();
    return () => window.removeEventListener("afterprint", after);
  }, [printing]);

  if (!profile) return null;

  const summary = pediatricianSummary(profile, state.exposures, state.logs, state.history);
  const first = allergenOrder && allergenOrder.length > 0 ? ALLERGEN_LABELS[allergenOrder[0]].split(" (")[0] : null;

  return (
    <GroupSection title="Pediatrician" footer="Free, always: safety is never paywalled.">
      <SettingsRow
        icon={<PrinterIcon size={18} />}
        iconTone="brand"
        label="Pediatrician summary"
        hint="Allergen introductions, flagged reactions and the last two weeks, on one page."
        trailing={
          <Button variant="secondary" size="sm" aria-label="Print summary" onClick={() => {
              track("pediatrician_summary_opened");
              track("print", { what: "pediatrician_summary" });
              setPrinting(true);
            }}
          >
            Print
          </Button>
        }
      />
      <SettingsRow
        icon={<ListNumbersIcon size={18} />}
        label="Allergen order"
        hint={first ? "Your pediatrician's order, " + first + " first" : "Recommended order. Change it if your pediatrician has one."}
        value={first ? "Custom" : "Recommended"}
        href="/allergens"
      />
      {printing ? (
        <li aria-hidden className="hidden print:block">
          <PediatricianPrintout summary={summary} />
        </li>
      ) : null}
    </GroupSection>
  );
}

function PediatricianPrintout({ summary }: { summary: PediatricianSummary }) {
  return (
    <div className="hidden print:fixed print:inset-0 print:z-[70] print:block print:h-full print:overflow-visible print:bg-surface print:p-10 print:text-fg">
      <h1 className="font-heading text-[24px] font-semibold">TinyTable feeding summary</h1>
      <p className="mt-1 text-[14px]">
        {summary.baby.name}, {summary.baby.ageMonths} months, {summary.baby.stage}
      </p>

      <section className="mt-6">
        <h2 className="font-heading text-[16px] font-semibold">Foods being avoided</h2>
        <p className="mt-1 text-[13px]">
          {summary.avoided.length > 0 ? summary.avoided.map((g) => ALLERGEN_LABELS[g]).join(", ") : "None recorded"}
        </p>
      </section>

      <section className="mt-4">
        <h2 className="font-heading text-[16px] font-semibold">Allergen introductions</h2>
        {summary.exposures.length === 0 ? (
          <p className="mt-1 text-[13px]">None introduced yet.</p>
        ) : (
          <table className="mt-1 w-full border-collapse text-left text-[12px]">
            <thead>
              <tr className="border-b-2 border-fg">
                <th className="py-1 pr-3">Group</th>
                <th className="py-1 pr-3">Status</th>
                <th className="py-1 pr-3">First tried</th>
                <th className="py-1 pr-3">Resolved</th>
                <th className="py-1">Note</th>
              </tr>
            </thead>
            <tbody>
              {summary.exposures.map((e) => (
                <tr key={e.group} className="border-b border-hairline align-top">
                  <td className="py-1 pr-3">{ALLERGEN_LABELS[e.group]}</td>
                  <td className="py-1 pr-3">{e.status}</td>
                  <td className="tabular py-1 pr-3">{e.firstTriedDate}</td>
                  <td className="tabular py-1 pr-3">{e.resolvedAt ?? ""}</td>
                  <td className="py-1">{e.note ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="mt-4">
        <h2 className="font-heading text-[16px] font-semibold">Reactions flagged</h2>
        {summary.recentReactions.length === 0 ? (
          <p className="mt-1 text-[13px]">None flagged.</p>
        ) : (
          <ul className="mt-1 list-disc pl-5 text-[13px]">
            {summary.recentReactions.map((log) => (
              <li key={log.id}>
                <span className="tabular">{log.date}</span>, {slotLabel(log.mealSlot)}
                {log.reactionNote ? ": " + log.reactionNote : ""}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-4">
        <h2 className="font-heading text-[16px] font-semibold">Last 14 days</h2>
        <p className="tabular mt-1 text-[13px]">
          {summary.mealsLogged14d} meals logged, {Math.round(summary.lovedRate14d * 100)}% loved
        </p>
      </section>

      <p className="mt-8 text-[11px] text-fg-muted">
        Generated by TinyTable on {formatDateLong(localIsoDate())}. Educational record, not medical advice.
      </p>
    </div>
  );
}
