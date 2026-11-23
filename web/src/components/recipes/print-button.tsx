"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line-strong bg-card px-3.5 text-[13px] font-medium text-ink-soft transition-colors hover:border-ink-soft hover:text-ink no-print">
      <Printer className="h-3.5 w-3.5" aria-hidden /> Print
    </button>
  );
}
