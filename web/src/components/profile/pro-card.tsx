"use client";

/**
 * Me: Pro status, at the top of the page (TT-14 client side). Honest trial
 * math: the trial ends in N days, then the plan's price unless cancelled.
 * "Restore purchases" re-syncs the device with what the Stripe webhook
 * stored server-side. Downgrading is a destructive change, so it confirms.
 */

import { useState } from "react";
import { ArrowDownIcon, ArrowsClockwiseIcon, CrownSimpleIcon } from "@phosphor-icons/react";
import { Badge, Button, ButtonLink, Panel, Sheet } from "@/components/ds";
import { useApp } from "@/lib/app-state";
import { PLANS, formatPrice, type Entitlement } from "@/lib/domain/billing";
import { track } from "@/lib/track";
import { SettingsRow } from "./settings-row";

/** "Trial ends in 3 days, then $79.99/yr unless canceled." */
export function trialLine(daysLeft: number, plan: Entitlement["plan"]): string {
  const suffix =
    plan === "monthly" ? formatPrice(1299) + "/mo" : plan === "yearly" ? formatPrice(7999) + "/yr" : "the plan price";
  const days = daysLeft + (daysLeft === 1 ? " day" : " days");
  return "Trial ends in " + days + ", then " + suffix + " unless canceled.";
}

interface EntitlementResponse {
  entitlement?: Entitlement | null;
  renewsAt?: string;
}

export function ProCard() {
  const { state, isPro, trialDaysLeft, grantEntitlement, downgrade } = useApp();
  const [confirming, setConfirming] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [restoreNote, setRestoreNote] = useState<string | null>(null);

  const plan = state.entitlement.plan;

  async function restorePurchases(): Promise<void> {
    setRestoring(true);
    setRestoreNote(null);
    track("purchases_restore");
    try {
      const res = await fetch("/api/entitlement?deviceId=" + encodeURIComponent(state.deviceId));
      const data = (await res.json()) as EntitlementResponse;
      if (data.entitlement) {
        grantEntitlement(data.entitlement);
        setRestoreNote("Purchases restored. Pro is back on.");
      } else {
        setRestoreNote("No purchases found for this device yet.");
      }
    } catch {
      setRestoreNote("Couldn't reach the store just now. Try again in a moment.");
    } finally {
      setRestoring(false);
    }
  }

  /** Quiet account rows under the Pro panel: restore (both tiers), downgrade (Pro). */
  const rows = (
    <ul className="mt-3 overflow-hidden rounded-panel bg-surface shadow-raised divide-y divide-hairline">
      <SettingsRow
        icon={<ArrowsClockwiseIcon size={18} />}
        label={restoring ? "Checking purchases" : "Restore purchases"}
        hint={restoreNote ?? "Already paid? Check the store again for this device."}
        chevron={false}
        disabled={restoring}
        onClick={() => void restorePurchases()}
      />
      {isPro ? (
        <SettingsRow icon={<ArrowDownIcon size={18} />} label="Downgrade to free" onClick={() => setConfirming(true)} />
      ) : null}
      <li className="sr-only" role="status">
        {restoreNote ?? ""}
      </li>
    </ul>
  );

  if (isPro) {
    return (
      <>
        <Panel as="section" aria-labelledby="pro-title" tone="surface">
          <div className="flex items-start gap-3">
            <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-fg-inverse">
              <CrownSimpleIcon size={22} weight="fill" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="pro-title" className="t-headline text-fg">
                  TinyTable Pro
                </h2>
                <Badge tone="brand">{trialDaysLeft !== null ? "Trial" : "Active"}</Badge>
              </div>
              <p className="t-callout tabular mt-1 text-fg-muted">
                {trialDaysLeft !== null ? trialLine(trialDaysLeft, plan) : "Thanks for backing TinyTable."}
              </p>
              <p className="t-footnote mt-2 text-fg-muted">
                Unlimited plans and swaps, the pantry planner, the allergen scheduler and printable summaries are on.
              </p>
            </div>
          </div>

          <Sheet
            open={confirming}
            onClose={() => setConfirming(false)}
            title="Downgrade to free?"
            footer={
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setConfirming(false)}>
                  Keep Pro
                </Button>
                <Button
                  variant="danger"
                  onClick={() => {
                    downgrade();
                    setConfirming(false);
                  }}
                >
                  Downgrade
                </Button>
              </div>
            }
          >
            <p className="t-body text-fg-muted">
              You&apos;ll keep the daily plan, the whole library, the tracker and every safety check. Unlimited plans, the pantry
              planner and the scheduler switch off.
            </p>
          </Sheet>
        </Panel>
        {rows}
      </>
    );
  }

  const yearly = PLANS.find((p) => p.id === "yearly");
  return (
    <>
      <Panel as="section" aria-labelledby="pro-title" tone="brand">
        <div className="flex items-start gap-3">
          <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface text-brand">
            <CrownSimpleIcon size={22} weight="fill" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="pro-title" className="t-headline text-fg">
              TinyTable Pro
            </h2>
            <p className="t-footnote tabular mt-0.5 font-semibold text-brand-fg">
              {formatPrice(1299) + "/mo or " + formatPrice(7999) + "/yr, 7-day free trial" + (yearly?.savingsLabel ? ". " + yearly.savingsLabel : "")}
            </p>
            <p className="t-callout mt-2 text-fg-muted">
              Unlimited plans and swaps, the pantry planner, the allergen scheduler and printable summaries. The daily plan, the
              library, the tracker and safety stay free, always.
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <ButtonLink href="/pricing" variant="primary">
            See what Pro adds
          </ButtonLink>
        </div>
      </Panel>
      {rows}
    </>
  );
}
