"use client";

import { openPip } from "@/lib/pip-bus";
import { Pip } from "@/components/pip/pip";

/**
 * PipFab — a floating round Pip for pages without the tab bar (cook mode).
 * Desktop/tablet only: on phones the centre tab button already opens Pip.
 */
export function PipFab({ className = "" }: { className?: string }) {
  return (
    <button
      type="button"
      aria-label="Ask Pip"
      title="Ask Pip"
      onClick={openPip}
      className={
        "fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-40 hidden h-16 w-16 items-center justify-center rounded-full border-2 border-white bg-butter shadow-card transition-transform hover:scale-105 active:translate-y-[3px] active:shadow-none md:flex " +
        className
      }
    >
      <Pip mood="happy" size={56} className="animate-pip-bob motion-reduce:animate-none" />
    </button>
  );
}
