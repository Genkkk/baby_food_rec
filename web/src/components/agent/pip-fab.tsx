"use client";

import { openPip } from "@/lib/pip-bus";
import { Pip } from "@/components/pip/pip";

/**
 * PipFab: a floating round Pip for pages without the tab bar (cook mode).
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
        "fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-40 hidden h-16 w-16 items-center justify-center rounded-full bg-butter shadow-float ring-4 ring-ink/90 transition-transform duration-150 ease-out hover:scale-105 active:scale-95 md:flex " +
        className
      }
    >
      <Pip mood="happy" size={56} className="animate-pip-bob motion-reduce:animate-none" />
    </button>
  );
}
