import type { HTMLAttributes, ReactNode } from "react";

/**
 * Card — v4: a paper surface with a 1px ink hairline and a soft layered
 * shadow (paper tone), or a flat tinted field with no shadow (any other tone).
 * Use sparingly: group with space and dividers first; never nest cards.
 */

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: "paper" | "cream" | "creamDeep" | "peach" | "butter" | "mint" | "sky" | "berry" | "lilac" | "plum" | "ink";
  /** lift adds the interactive hover treatment */
  lift?: boolean;
}

const TONE: Record<NonNullable<CardProps["tone"]>, string> = {
  paper: "bg-paper shadow-card",
  cream: "bg-cream ring-1 ring-line",
  creamDeep: "bg-cream-deep",
  peach: "bg-peach-soft",
  butter: "bg-butter-soft",
  mint: "bg-mint-soft",
  sky: "bg-sky-soft",
  berry: "bg-berry-soft",
  lilac: "bg-lilac-soft",
  plum: "bg-plum text-cream",
  ink: "bg-ink text-cream",
};

export function Card({ tone = "paper", lift, className = "", children, ...rest }: CardProps) {
  return (
    <div
      className={
        "rounded-card " +
        TONE[tone] +
        (lift ? " transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-float" : "") +
        (className ? " " + className : "")
      }
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardTitle({ children, className = "", sub }: { children: ReactNode; className?: string; sub?: ReactNode }) {
  return (
    <div className={"flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 " + className}>
      <h2 className="font-display text-[20px] font-bold leading-tight text-current">{children}</h2>
      {sub ? <div className="text-[13px] font-medium opacity-75">{sub}</div> : null}
    </div>
  );
}
