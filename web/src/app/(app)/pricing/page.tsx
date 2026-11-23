"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { MedicalDisclaimer } from "@/components/disclaimer";
import { useApp } from "@/lib/app-state";
import { formatPrice, PLANS, type Entitlement } from "@/lib/domain/billing";
import { Check } from "lucide-react";

const PRO = [
  "Unlimited plans, swaps and regenerations",
  "Ask to adjust in plain words",
  "Two-week allergen schedule",
  "Pantry matcher with a shopping list",
  "Printable plan and pediatrician summary",
];
const FREE = [
  "One safety-screened plan a day",
  "Full recipe library with safety verdicts",
  "Allergen tracker and reaction log",
  "Both unit systems",
];

export default function PricingPage() {
  const app = useApp();
  const { isPro, state, trialDaysLeft } = app;
  const [selected, setSelected] = useState<"monthly" | "yearly">("yearly");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const plan = PLANS.find((p) => p.id === selected)!;

  async function checkout() {
    setBusy(true);
    try {
      const res = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ planId: selected }) });
      if (!res.ok) throw new Error("checkout_failed");
      const data = (await res.json()) as { entitlement: Entitlement };
      app.grantEntitlement(data.entitlement, true);
      setDone(true);
    } catch {
      setDone(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header className="max-w-2xl">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Less than one delivered baby meal a month
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-soft">
          A delivered baby blend costs {formatPrice(392)} to {formatPrice(649)}. Pro costs less per month and plans every
          meal from 6 months to age two.
        </p>
      </header>

      {done ? (
        <div className="card border-clay/30 bg-clay-soft/40 p-6 animate-pop">
          <h2 className="font-display text-xl font-semibold text-ink">Trial started</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            Unlimited plans are live on this device. This is a simulated payment, no card was charged.
          </p>
          <div className="mt-5 flex gap-2">
            <Button onClick={() => (window.location.href = "/today")}>Plan today</Button>
            <Button variant="ghost" onClick={() => setDone(false)}>Back</Button>
          </div>
        </div>
      ) : isPro ? (
        <div className="card p-6">
          <h2 className="font-display text-xl font-semibold text-ink">You are on Pro</h2>
          <p className="nums mt-1.5 text-sm text-ink-soft">
            {trialDaysLeft !== null ? trialDaysLeft + " trial day" + (trialDaysLeft === 1 ? "" : "s") + " left, " : ""}
            renews {state.entitlement.expiresAt} (simulated, no card on file)
          </p>
          <Button variant="danger" size="sm" className="mt-4" onClick={app.downgrade}>Cancel</Button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="card-flat p-6">
            <p className="text-sm font-semibold text-ink">Free</p>
            <p className="nums mt-1 text-4xl font-semibold text-ink">$0</p>
            <p className="text-xs text-ink-faint">Forever, no card</p>
            <ul className="mt-5 space-y-2.5 text-sm text-ink-soft">
              {FREE.map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-clay" aria-hidden />{f}</li>)}
            </ul>
            <p className="mt-5 rounded-lg bg-bg-subtle px-3 py-2.5 text-xs leading-relaxed text-ink-soft">
              Safety is never paywalled. The tracker, redline screens and reaction log are free for every family.
            </p>
          </div>
          <div className="card p-6">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-ink">Pro</p>
              <span className="rounded-full bg-amber px-2.5 py-0.5 text-[11px] font-semibold text-white">7-day free trial</span>
            </div>
            <p className="nums mt-1 text-4xl font-semibold text-ink">{formatPrice(plan.perMonthCents)}<span className="text-sm font-normal text-ink-faint">/mo</span></p>
            <p className="nums text-xs text-ink-faint">
              {selected === "yearly" ? formatPrice(PLANS[1].priceCents) + " a year, save 49%" : "Monthly, switch to annual any time"}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Billing period">
              {(["monthly", "yearly"] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={selected === id}
                  onClick={() => setSelected(id)}
                  className={"h-9 rounded-lg border text-[13px] font-medium transition-colors " + (selected === id ? "border-clay bg-clay text-white" : "border-line-strong bg-card text-ink-soft hover:border-ink-soft")}
                >
                  {id === "yearly" ? "Annual" : "Monthly"}
                </button>
              ))}
            </div>
            <ul className="mt-4 space-y-2.5 text-sm text-ink-soft">
              {PRO.map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-clay" aria-hidden />{f}</li>)}
            </ul>
            <Button size="lg" className="mt-5 w-full" onClick={checkout} disabled={busy}>
              {busy ? "Starting trial" : "Start free trial"}
            </Button>
            <p className="mt-2 text-center text-[11px] text-ink-faint">Demo checkout, simulated payment, no card required. Production swaps in Stripe.</p>
          </div>
        </div>
      )}

      <dl className="grid gap-4 sm:grid-cols-3">
        {[
          ["Priced under the apps you already pay for", "Solid Starts is $19.99 a month, Huckleberry $14.99. TinyTable Pro is $12.99 monthly or $6.67 on annual."],
          ["Cancel in one tap", "Simulated in v1. When Stripe lands, cancellation stays one tap, no dark patterns."],
          ["Your baby's data stays yours", "Everything lives on your device in v1. No accounts, no ads, no selling."],
        ].map(([t, b]) => (
          <div key={t} className="border-t border-line pt-3">
            <dt className="text-sm font-semibold text-ink">{t}</dt>
            <dd className="mt-1 text-[13px] leading-relaxed text-ink-soft">{b}</dd>
          </div>
        ))}
      </dl>

      <MedicalDisclaimer />
    </div>
  );
}
