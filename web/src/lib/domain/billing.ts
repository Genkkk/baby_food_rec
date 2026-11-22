/**
 * Monetization model — researched against the category (see
 * docs/product/01-market-research.md): Solid Starts $19.99/mo·$99.99/yr,
 * Huckleberry $11.99–14.99/mo, Annabel Karmel £4.99/mo, 7-day trials the norm.
 *
 * TinyTable prices below the premium anchor to convert first-time planners,
 * above the sleep-app floor to signal substance.
 */

export const FREE_DAILY_PLANS = 1; // free tier: 1 plan generation per day
export const PRO_DAILY_PLANS = Infinity;

export interface Plan {
  id: "monthly" | "yearly";
  label: string;
  priceCents: number;
  /** Per-month equivalent in cents, for display. */
  perMonthCents: number;
  periodDays: number;
  savingsLabel?: string;
  trialDays: number;
}

export const PLANS: Plan[] = [
  {
    id: "monthly",
    label: "Monthly",
    priceCents: 1299,
    perMonthCents: 1299,
    periodDays: 30,
    trialDays: 7,
  },
  {
    id: "yearly",
    label: "Annual",
    priceCents: 7999,
    perMonthCents: 667,
    periodDays: 365,
    savingsLabel: "Save 49%",
    trialDays: 7,
  },
];

export interface Entitlement {
  tier: "free" | "pro";
  /** ISO date entitlement was granted (trial or purchase). */
  since: string | null;
  plan: "trial" | "monthly" | "yearly" | null;
  /** ISO date the entitlement expires (null = free forever). */
  expiresAt: string | null;
}

export const FREE_ENTITLEMENT: Entitlement = {
  tier: "free",
  since: null,
  plan: null,
  expiresAt: null,
};

export function isProActive(e: Entitlement, today = new Date().toISOString().slice(0, 10)): boolean {
  if (e.tier !== "pro") return false;
  if (!e.expiresAt) return false;
  return e.expiresAt >= today;
}

export function dailyQuota(e: Entitlement): number {
  return isProActive(e) ? PRO_DAILY_PLANS : FREE_DAILY_PLANS;
}

export function formatPrice(cents: number): string {
  const dollars = cents / 100;
  return dollars % 1 === 0 ? `$${dollars.toFixed(0)}` : `$${dollars.toFixed(2)}`;
}
