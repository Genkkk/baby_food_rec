"use client";

import { PrinterIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ds";
import { track } from "@/lib/track";

/** "Print" for the shared table: daycare fridges and grandparents' counters. */
export function PrintButton() {
  return (
    <Button
      variant="secondary"
      size="sm"
      icon={<PrinterIcon size={16} weight="bold" aria-hidden />}
      onClick={() => {
        track("print", { from: "share" });
        window.print();
      }}
      className="print:hidden"
    >
      Print
    </Button>
  );
}
