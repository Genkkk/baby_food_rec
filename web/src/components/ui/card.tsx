import type { HTMLAttributes, ReactNode } from "react";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: "paper" | "cream" | "creamDeep" | "peach" | "butter" | "mint" | "sky" | "berry" | "lilac";
  /** lift adds the interactive hover treatment */
  lift?: boolean;
}

const TONE: Record<NonNullable<CardProps["tone"]>, string> = {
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

export function Card({ tone = "paper", lift, className = "", children, ...rest }: CardProps) {
  return (
    <div
      className={
        "rounded-card border-2 border-line shadow-card " +
        TONE[tone] +
        (lift ? " transition-transform duration-150 hover:-translate-y-0.5" : "") +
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
    <div className={"flex flex-wrap items-baseline justify-between gap-2 " + className}>
      <h2 className="font-display text-[20px] font-bold leading-tight tracking-tight text-cocoa">{children}</h2>
      {sub ? <div className="text-[13px] text-cocoa-soft">{sub}</div> : null}
    </div>
  );
}
