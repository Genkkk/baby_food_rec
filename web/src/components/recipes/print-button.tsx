"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-1.5 text-xs font-extrabold text-clay-deep hover:text-clay no-print"
    >
      <Printer className="h-3.5 w-3.5" aria-hidden /> Print
    </button>
  );
}
