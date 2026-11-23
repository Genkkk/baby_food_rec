"use client";

/**
 * Me §4.7 — the Pro-gated pediatrician summary. Prints a hidden one-pager
 * built from pediatricianSummary() (pure, @/lib/domain/tracking).
 */

import { useEffect, useState } from "react";
import { PaywallSheet } from "@/components/pricing/pricing-sheet";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { useApp } from "@/lib/app-state";
import { pediatricianSummary, localIsoDate, type PediatricianSummary } from "@/lib/domain/tracking";
import { ALLERGEN_LABELS } from "@/lib/domain/types";
import { formatDateLong, slotLabel } from "@/lib/format";

export function PediatricianCard() {
  const { state, isPro } = useApp();
  const [paywallOpen, setPaywallOpen] = useState(false);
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

  if (!isPro) {
    return (
      <Card className="p-5">
        <CardTitle sub="Pro">Pediatrician summary</CardTitle>
        <p className="mt-2 text-[13px] leading-relaxed text-cocoa-soft">
          A one-page feeding record — allergen introductions, flagged reactions and how meals
          have been going — to hand over at checkups.
        </p>
        <div className="mt-4">
          <Button variant="secondary" size="sm" onClick={() => setPaywallOpen(true)}>
            Unlock with Pro
          </Button>
        </div>
        <PaywallSheet
          open={paywallOpen}
          onClose={() => setPaywallOpen(false)}
          reason="Printable pediatrician summaries are part of Pro."
        />
      </Card>
    );
  }

  const summary = pediatricianSummary(profile, state.exposures, state.logs, state.history);

  return (
    <Card className="p-5">
      <CardTitle sub="Opens your print dialog">Pediatrician summary</CardTitle>
      <p className="mt-2 text-[13px] leading-relaxed text-cocoa-soft">
        Allergen introductions, flagged reactions and the last two weeks, on one page.
      </p>
      <div className="mt-4">
        <Button variant="mint" size="sm" onClick={() => setPrinting(true)}>
          Print summary
        </Button>
      </div>
      {printing ? <PediatricianPrintout summary={summary} /> : null}
    </Card>
  );
}

function PediatricianPrintout({ summary }: { summary: PediatricianSummary }) {
  return (
    <div
      aria-hidden
      className="hidden print:fixed print:inset-0 print:z-[70] print:block print:h-full print:overflow-visible print:bg-paper print:p-10 print:text-cocoa"
    >
      <h1 className="font-display text-[24px] font-extrabold">TinyTable feeding summary</h1>
      <p className="mt-1 text-[14px]">
        {summary.baby.name} · {summary.baby.ageMonths} months · {summary.baby.stage}
      </p>

      <section className="mt-6">
        <h2 className="font-display text-[16px] font-bold">Foods being avoided</h2>
        <p className="mt-1 text-[13px]">
          {summary.avoided.length > 0 ? summary.avoided.map((g) => ALLERGEN_LABELS[g]).join(", ") : "None recorded"}
        </p>
      </section>

      <section className="mt-4">
        <h2 className="font-display text-[16px] font-bold">Allergen introductions</h2>
        {summary.exposures.length === 0 ? (
          <p className="mt-1 text-[13px]">None introduced yet.</p>
        ) : (
          <table className="mt-1 w-full border-collapse text-left text-[12px]">
            <thead>
              <tr className="border-b-2 border-cocoa">
                <th className="py-1 pr-3">Group</th>
                <th className="py-1 pr-3">Status</th>
                <th className="py-1 pr-3">First tried</th>
                <th className="py-1 pr-3">Resolved</th>
                <th className="py-1">Note</th>
              </tr>
            </thead>
            <tbody>
              {summary.exposures.map((e) => (
                <tr key={e.group} className="border-b border-line align-top">
                  <td className="py-1 pr-3">{ALLERGEN_LABELS[e.group]}</td>
                  <td className="py-1 pr-3">{e.status}</td>
                  <td className="nums py-1 pr-3">{e.firstTriedDate}</td>
                  <td className="nums py-1 pr-3">{e.resolvedAt ?? "—"}</td>
                  <td className="py-1">{e.note ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="mt-4">
        <h2 className="font-display text-[16px] font-bold">Reactions flagged</h2>
        {summary.recentReactions.length === 0 ? (
          <p className="mt-1 text-[13px]">None flagged.</p>
        ) : (
          <ul className="mt-1 list-disc pl-5 text-[13px]">
            {summary.recentReactions.map((log) => (
              <li key={log.id}>
                <span className="nums">{log.date}</span> · {slotLabel(log.mealSlot)}
                {log.reactionNote ? " — " + log.reactionNote : ""}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-4">
        <h2 className="font-display text-[16px] font-bold">Last 14 days</h2>
        <p className="nums mt-1 text-[13px]">
          {summary.mealsLogged14d} meals logged · {Math.round(summary.lovedRate14d * 100)}% loved
        </p>
      </section>

      <p className="mt-8 text-[11px] text-cocoa-soft">
        Generated by TinyTable · {formatDateLong(localIsoDate())} · Educational record — not
        medical advice.
      </p>
    </div>
  );
}
