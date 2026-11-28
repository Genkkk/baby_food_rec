import type { HTMLAttributes } from "react";

export type ChipTone = "cocoa" | "paper" | "peach" | "butter" | "mint" | "sky" | "berry" | "lilac" | "plum";

const TONE: Record<ChipTone, string> = {
  cocoa: "bg-ink text-cream",
  paper: "bg-paper text-cocoa ring-1 ring-line",
  peach: "bg-peach-soft text-peach-deep",
  butter: "bg-butter-soft text-butter-deep",
  mint: "bg-mint-soft text-mint-deep",
  sky: "bg-sky-soft text-sky-deep",
  berry: "bg-berry-soft text-berry-deep",
  lilac: "bg-lilac-soft text-lilac-deep",
  plum: "bg-plum-soft text-plum",
};

export interface ChipProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: ChipTone;
}

export function Chip({ tone = "paper", className = "", children, ...rest }: ChipProps) {
  return (
    <span
      className={
        "inline-flex min-h-[26px] items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-bold leading-none " +
        TONE[tone] +
        (className ? " " + className : "")
      }
      {...rest}
    >
      {children}
    </span>
  );
}

/**
 * Sticker — v4: a flat, confident label with a leading dot (first taste,
 * badges). No rotation, no white border: the sticker-book era is over.
 * `rotate` is accepted for API compatibility and ignored.
 */
export function Sticker({
  tone = "butter",
  rotate,
  className = "",
  children,
  ...rest
}: ChipProps & { rotate?: number }) {
  void rotate;
  return (
    <span
      className={
        "inline-flex min-h-[26px] items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-extrabold leading-none " +
        TONE[tone] +
        (className ? " " + className : "")
      }
      {...rest}
    >
      <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
      {children}
    </span>
  );
}
