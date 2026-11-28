"use client";

/**
 * PaywallSheet: the paywall as a sheet, opened from a moment of proven value
 * (swap limits, pantry planner, scheduler, print, favorites). Week, Pantry,
 * Recipes and Journal import it: keep the name and props stable.
 */

import { Sheet } from "@/components/ds";
import { PaywallPanel } from "./paywall";

export function PaywallSheet({
  open,
  onClose,
  reason,
}: {
  open: boolean;
  onClose: () => void;
  /** One honest sentence about why this appeared, e.g. "Today's free plan is already on the table." */
  reason?: string;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="TinyTable Pro" description="7-day free trial. Safety is never paywalled.">
      <PaywallPanel reason={reason} onDone={onClose} />
    </Sheet>
  );
}
