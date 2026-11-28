"use client";

import { CheckIcon } from "@phosphor-icons/react";
import { formatPrice, PLANS } from "@/lib/domain/billing";
import { Button, ButtonLink, Sheet } from "@/components/ds";

const PERKS = [
  "14-day allergen introduction scheduler",
  "Unlimited plans, swaps and regenerations",
  "Pantry planner: cook from what you have",
  "Favorites and the week view",
];

/** An honest, soft paywall: what Pro is, what it costs, one way out. */
export function PaywallSheet({ open, onClose, feature }: { open: boolean; onClose: () => void; feature: string }) {
  const monthly = PLANS.find((p) => p.id === "monthly");
  const yearly = PLANS.find((p) => p.id === "yearly");
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`${feature} is part of Pro`}
      description="7-day free trial, cancel anytime."
      footer={
        <div className="flex flex-col gap-2">
          <ButtonLink href="/pricing" size="lg" block>
            See Pro plans
          </ButtonLink>
          <Button variant="plain" block onClick={onClose}>
            Not now
          </Button>
        </div>
      }
    >
      <ul className="divide-y divide-hairline rounded-panel bg-sunken/60 px-4">
        {PERKS.map((p) => (
          <li key={p} className="t-body flex items-center gap-3 py-3 text-fg">
            <span aria-hidden className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
              <CheckIcon size={14} weight="bold" />
            </span>
            {p}
          </li>
        ))}
      </ul>
      <p className="tabular mt-4 font-heading text-[20px] font-semibold text-fg">
        {monthly ? formatPrice(monthly.priceCents) + "/mo" : ""}
        {monthly && yearly ? <span className="text-fg-subtle"> or </span> : ""}
        {yearly ? formatPrice(yearly.priceCents) + "/yr" : ""}
      </p>
      <p className="t-callout mt-1 text-fg-muted">Tracking, reactions, the pediatrician summary and the daily plan always stay free.</p>
    </Sheet>
  );
}
