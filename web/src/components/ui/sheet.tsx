"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  /** tone tints the sheet background */
  tone?: "paper" | "cream" | "creamDeep" | "peach" | "butter" | "mint" | "sky" | "berry" | "lilac";
  children: ReactNode;
  /** Sticky footer content (actions) rendered above the safe area. */
  footer?: ReactNode;
}

const TONE: Record<NonNullable<SheetProps["tone"]>, string> = {
  paper: "bg-paper",
  cream: "bg-cream",
  creamDeep: "bg-cream-deep",
  peach: "bg-peach-soft",
  butter: "bg-butter-soft",
  mint: "bg-mint-soft",
  sky: "bg-sky-soft",
  berry: "bg-berry-soft",
  lilac: "bg-lilac-soft",
};

export function Sheet({ open, onClose, title, tone = "paper", children, footer }: SheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // move focus into the sheet
    panelRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="presentation">
      <div
        className="absolute inset-0 animate-[fade-in_200ms_ease-out_both] bg-ink/40 backdrop-blur-[3px]"
        onClick={onClose}
        aria-hidden
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === "string" ? title : "Sheet"}
        tabIndex={-1}
        className={
          "relative max-h-[88dvh] w-full max-w-lg animate-rise overflow-hidden rounded-t-sheet shadow-float outline-none sm:mb-6 sm:rounded-sheet " +
          TONE[tone]
        }
      >
        <div aria-hidden className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-cocoa/15" />
        <div className="flex items-center justify-between gap-3 px-6 pt-3">
          <div className="font-display text-[24px] font-bold leading-tight text-cocoa">{title}</div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-11 w-11 -mr-1.5 shrink-0 items-center justify-center rounded-full bg-cocoa/[0.07] text-cocoa-soft transition-colors hover:bg-cocoa/[0.12] hover:text-cocoa"
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
              <path d="M5 5l10 10M15 5L5 15" />
            </svg>
          </button>
        </div>
        <div className="max-h-[64dvh] overflow-y-auto overscroll-contain px-6 py-4">{children}</div>
        {footer ? (
          <div className="border-t border-line bg-paper/80 px-6 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
