"use client";

import { Check } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { Plan } from "@/lib/types";

/**
 * Pricing plan card (billing v2).
 *
 * Visual vocabulary reuses the SectionCard treatment (`rounded-3xl bg-card`
 * + `ring-1 ring-foreground/5` + the soft `0_10px_40px_-18px` shadow) so the
 * cards read as part of the same system as ProfileEdit's sections.
 *
 * The highlighted plan (yearly) layers THREE subtle cues — none of which
 * scream "AI template":
 *   1. a primary-tinted gradient wash INSIDE the card body (vs. a flat fill),
 *   2. a slightly thicker ring (`ring-primary/30` instead of `ring-foreground/5`),
 *   3. a small "推荐" pill that sits on the top edge so the eye finds it first.
 *
 * Micro-interactions:
 *   - the whole card lifts -1px on hover (`-translate-y-1`) with a deeper
 *     shadow — signals "this is clickable" without rotating / scaling tricks,
 *   - the CTA inherits the global `<Button>` hover treatment for consistency.
 *
 * Money: `¥${price_fen / 100}` (¥18 / ¥128) per the money convention.
 */
const BENEFITS: Record<string, string[]> = {
  monthly: ["每日 50 次推荐额度", "解锁「按食材搭配」", "更高品质 AI 搭配"],
  yearly: [
    "每日 50 次推荐额度",
    "解锁「按食材搭配」",
    "更高品质 AI 搭配",
    "年卡更划算(约 7 折)",
  ],
};

/** Computes the per-month unit price for the "折合 ¥X/月" hint.
 *  Only shown when it carries a discount signal — i.e. period_days > 30
 *  (yearly). On the monthly plan the hint would just echo the headline
 *  price, so we hide it to keep the row quiet.
 */
function monthlyAverage(plan: Plan): number | null {
  if (!plan.period_days || plan.period_days <= 30) return null;
  return Math.round((plan.price_fen / (plan.period_days / 30)) / 100);
}

export function PricingCard({
  plan,
  highlight,
  ctaLabel,
  onOpen,
}: {
  plan: Plan;
  highlight?: boolean;
  ctaLabel: string;
  onOpen: () => void;
}) {
  const benefits = BENEFITS[plan.plan_id] ?? BENEFITS.monthly;
  const perMonth = monthlyAverage(plan);
  return (
    <section
      className={cn(
        "group relative flex flex-col gap-4 rounded-3xl bg-card px-5 py-6 shadow-[0_10px_40px_-18px_rgba(28,25,23,0.18)] ring-1 ring-foreground/5 transition-[transform,box-shadow] duration-200 sm:px-6",
        "hover:-translate-y-1 hover:shadow-[0_18px_50px_-22px_rgba(28,25,23,0.28)]",
        highlight && "ring-2 ring-primary/30",
      )}
    >
      {/* Highlight wash — a soft warm gradient INSIDE the card, not a flat tint.
          The wash div is self-contained via rounded-3xl so it follows the card's
          corners; the section no longer needs overflow-hidden, which would clip
          the 推荐 pill that sits above the top edge at -top-2.5. */}
      {highlight && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-3xl bg-gradient-to-br from-primary/8 via-primary/3 to-transparent"
        />
      )}

      {/* 推荐 pill — sits on the top edge so the eye lands first. */}
      {highlight && (
        <span className="absolute -top-2.5 left-5 z-10 inline-flex items-center rounded-full bg-primary px-2.5 py-0.5 text-[0.65rem] font-semibold tracking-wide text-primary-foreground shadow-sm shadow-primary/30">
          推荐
        </span>
      )}

      <div className="relative flex flex-col gap-1">
        <h3 className="text-lg font-bold tracking-tight text-foreground">
          {plan.label}
        </h3>
        <p className="text-sm text-muted-foreground">{plan.period_days} 天</p>
      </div>

      <div className="relative flex items-baseline gap-1.5">
        <span className="text-3xl font-bold tabular-nums tracking-tight text-foreground">
          <span className="mr-0.5 text-2xl font-semibold text-foreground/80">
            ¥
          </span>
          {plan.price_fen / 100}
        </span>
        {perMonth !== null && (
          <span className="text-xs text-muted-foreground">
            折合 ¥{perMonth}/月
          </span>
        )}
      </div>

      <ul className="relative flex flex-col gap-2.5">
        {benefits.map((b) => (
          <li
            key={b}
            className="flex items-start gap-2 text-sm text-foreground/80"
          >
            <Check
              className="mt-0.5 size-4 shrink-0 text-secondary"
              strokeWidth={2.4}
              aria-hidden="true"
            />
            <span>{b}</span>
          </li>
        ))}
      </ul>

      <Button
        variant={highlight ? "default" : "outline"}
        size="lg"
        className="relative mt-1 w-full h-11"
        onClick={onOpen}
      >
        {ctaLabel}
      </Button>
    </section>
  );
}
