import type { HTMLAttributes } from "react";

export type ChipTone = "cocoa" | "paper" | "peach" | "butter" | "mint" | "sky" | "berry" | "lilac";

const TONE: Record<ChipTone, string> = {
  cocoa: "bg-cocoa text-cream",
  paper: "bg-paper text-cocoa border-2 border-line",
  peach: "bg-peach-soft text-peach-deep",
  butter: "bg-butter-soft text-butter-deep",
  mint: "bg-mint-soft text-mint-deep",
  sky: "bg-sky-soft text-sky-deep",
  berry: "bg-berry-soft text-berry-deep",
  lilac: "bg-lilac-soft text-lilac-deep",
};

export interface ChipProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: ChipTone;
}

export function Chip({ tone = "paper", className = "", children, ...rest }: ChipProps) {
  return (
    <span
      className={
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-bold leading-none " +
        TONE[tone] +
        (className ? " " + className : "")
      }
      {...rest}
    >
      {children}
    </span>
  );
}

/** Sticker — a slightly rotated label with a white border, for badges. */
export function Sticker({
  tone = "butter",
  rotate = -2,
  className = "",
  children,
  ...rest
}: ChipProps & { rotate?: number }) {
  return (
    <span
      style={{ transform: `rotate(${rotate}deg)` }}
      className={
        "inline-flex items-center gap-1 rounded-full border-2 border-white px-2.5 py-1 text-[12px] font-extrabold leading-none shadow-sticker " +
        TONE[tone] +
        (className ? " " + className : "")
      }
      {...rest}
    >
      {children}
    </span>
  );
}
