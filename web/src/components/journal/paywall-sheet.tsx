"use client";

import Link from "next/link";
import { formatPrice, PLANS } from "@/lib/domain/billing";
import { Button, Card, Sheet } from "@/components/ui";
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
          <Button variant="primary" full>
            <Link href="/pricing" className="no-underline">
              See Pro plans
            </Link>
          </Button>
          <Button variant="ghost" full onClick={onClose}>
            Not now
          </Button>
        </div>
      }
    >
      <Card tone="paper" className="flex flex-col gap-3 p-4">
        <ul className="flex flex-col gap-2">
          {PERKS.map((p) => (
            <li key={p} className="flex items-start gap-2 text-[14px] leading-snug text-cocoa">
              <span aria-hidden className="mt-1 h-2 w-2 shrink-0 rounded-full bg-mint" />
              {p}
            </li>
          ))}
        </ul>
        <p className="nums font-display text-[17px] font-bold text-cocoa">
          {monthly ? formatPrice(monthly.priceCents) + "/mo" : ""}
          {monthly && yearly ? " · " : ""}
          {yearly ? formatPrice(yearly.priceCents) + "/yr" : ""}
          <span className="ml-1 text-[13px] font-normal text-cocoa-soft">· 7-day free trial</span>
        </p>
        <p className="text-[12px] leading-relaxed text-cocoa-faint">
          Tracking, reactions, lookups and the daily plan always stay free.
        </p>
      </Card>
    </Sheet>
  );
}
