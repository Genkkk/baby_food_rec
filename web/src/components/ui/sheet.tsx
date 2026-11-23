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
        className="absolute inset-0 bg-cocoa/30 backdrop-blur-[2px]"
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
          "relative max-h-[86dvh] w-full max-w-lg animate-rise overflow-hidden rounded-t-sheet border-2 border-line shadow-card outline-none " +
          TONE[tone]
        }
      >
        <div className="flex items-center justify-between gap-3 px-5 pt-4">
          <div className="font-display text-[20px] font-bold tracking-tight text-cocoa">{title}</div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-cream-deep text-cocoa-soft hover:text-cocoa"
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
              <path d="M5 5l10 10M15 5L5 15" />
            </svg>
          </button>
        </div>
        <div className="max-h-[62dvh] overflow-y-auto px-5 py-4">{children}</div>
        {footer ? (
          <div className="border-t-2 border-line bg-paper/60 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
