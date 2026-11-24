"use client";

import type { ReactNode } from "react";
import { Pip } from "./pip";

/**
 * PipBubble — Pip on the left, a rounded speech bubble on the right. The
 * default surface for everything Pip says on a page (nudges, reasons, notes).
 */

export type BubbleTone = "paper" | "cream" | "butter" | "mint" | "peach" | "berry" | "sky" | "lilac";

const TONE_BG: Record<BubbleTone, string> = {
  paper: "bg-paper",
  cream: "bg-cream",
  butter: "bg-butter-soft",
  mint: "bg-mint-soft",
  peach: "bg-peach-soft",
  berry: "bg-berry-soft",
  sky: "bg-sky-soft",
  lilac: "bg-lilac-soft",
};

export interface PipBubbleProps {
  mood?: Parameters<typeof Pip>[0]["mood"];
  size?: number;
  tone?: BubbleTone;
  className?: string;
  children?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
}

export function PipBubble({
  mood = "happy",
  size = 56,
  tone = "paper",
  className = "",
  children,
  actionLabel,
  onAction,
}: PipBubbleProps) {
  return (
    <div className={"flex items-start gap-2.5 " + className}>
      <Pip mood={mood} size={size} className="shrink-0" />
      <div
        className={
          "relative min-w-0 flex-1 rounded-card border-2 border-line px-4 py-3 shadow-card " + TONE_BG[tone]
        }
      >
        {/* tail pointing at Pip */}
        <span
          aria-hidden
          className="absolute -left-[9px] top-[26%] h-3.5 w-3.5 rotate-45 border-b-2 border-l-2 border-line bg-inherit"
        />
        {children ? <div className="text-[14px] leading-relaxed text-cocoa">{children}</div> : null}
        {actionLabel && onAction ? (
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={onAction}
              className="btn-edge-primary min-h-9 rounded-full bg-peach px-3.5 font-display text-[13px] font-bold text-white shadow-pop transition-[transform,box-shadow,background-color] duration-150 ease-out hover:bg-peach-deep active:translate-y-[4px] active:shadow-none"
            >
              {actionLabel}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
