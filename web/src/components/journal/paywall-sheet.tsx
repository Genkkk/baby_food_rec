"use client";

import { formatPrice, PLANS } from "@/lib/domain/billing";
import { Button, ButtonLink, Sheet } from "@/components/ui";
import { Pip } from "./art";

const PERKS = [
  "Unlimited plans, swaps and regenerations",
  "Pantry planner — cook from what you have",
  "14-day allergen introduction scheduler",
  "Pediatrician summary and print",
  "Favourites and the week view",
];

/** An honest, soft paywall: what Pro is, what it costs, one way out. */
export function PaywallSheet({ open, onClose, feature }: { open: boolean; onClose: () => void; feature: string }) {
  const monthly = PLANS.find((p) => p.id === "monthly");
  const yearly = PLANS.find((p) => p.id === "yearly");
  return (
    <Sheet
      open={open}
      onClose={onClose}
      tone="butter"
      title={
        <span className="flex items-center gap-2">
          <Pip mood="excited" size={30} />
          {feature} is part of Pro
        </span>
      }
      footer={
        <div className="flex flex-col gap-2">
          <ButtonLink href="/pricing" variant="primary" size="lg" full>
            See Pro plans
          </ButtonLink>
          <Button variant="ghost" full onClick={onClose}>
            Not now
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <ul className="divide-y divide-line rounded-card bg-paper px-4 shadow-card">
          {PERKS.map((p) => (
            <li key={p} className="flex items-center gap-3 py-3 text-[15px] leading-snug text-cocoa">
              <span aria-hidden className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-mint-soft text-mint-deep">
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3.5 8.5 L6.5 11.5 L12.5 4.5" />
                </svg>
              </span>
              {p}
            </li>
          ))}
        </ul>
        <p className="nums font-display text-[20px] font-extrabold text-cocoa">
          {monthly ? formatPrice(monthly.priceCents) + "/mo" : ""}
          {monthly && yearly ? " · " : ""}
          {yearly ? formatPrice(yearly.priceCents) + "/yr" : ""}
          <span className="ml-1 font-body text-[13px] font-semibold text-cocoa-soft">· 7-day free trial</span>
        </p>
        <p className="-mt-2 text-[13px] leading-relaxed text-cocoa-soft">
          Tracking, reactions, lookups and the daily plan always stay free.
        </p>
      </div>
    </Sheet>
  );
}
