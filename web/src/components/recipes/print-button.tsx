"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-1.5 rounded-full border-2 border-line bg-card px-4 py-2 text-sm font-bold text-ink-soft transition-colors hover:border-line-strong hover:text-ink no-print"
    >
      <Printer className="h-3.5 w-3.5" aria-hidden /> Print
    </button>
  );
}
