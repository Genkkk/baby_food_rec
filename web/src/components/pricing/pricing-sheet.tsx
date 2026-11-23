"use client";

/**
 * PaywallSheet — the paywall as a bottom sheet, opened from any moment of
 * proven value (brief §9: swap limits, pantry, scheduler, print).
 */

import { Sheet } from "@/components/ui/sheet";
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
    <Sheet open={open} onClose={onClose} title="TinyTable Pro" tone="butter">
      <PaywallPanel reason={reason} onDone={onClose} />
    </Sheet>
  );
}
