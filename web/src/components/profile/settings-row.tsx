"use client";

/**
 * Me building blocks (v4): the iOS inset-grouped settings pattern.
 * GroupSection = a small header, a Group surface of rows, and an optional
 * footnote. SettingsRow = icon tile, label, current value, chevron; renders
 * a Link (href), a button (onClick) or a static row.
 */

import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { Group } from "@/components/ui/layout";

export function GroupSection({
  title,
  footer,
  action,
  children,
  id,
}: {
  title: string;
  footer?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  id?: string;
}) {
  const headingId = id ?? "me-" + title.toLowerCase().replace(/[^a-z]+/g, "-");
  return (
    <section aria-labelledby={headingId} className="mt-8 first:mt-0">
      <div className="mb-2 flex items-end justify-between gap-3 px-1">
        <h2 id={headingId} className="font-display text-[20px] font-bold leading-tight text-cocoa">
          {title}
        </h2>
        {action}
      </div>
      <Group>{children}</Group>
      {footer ? <div className="mt-2 px-4 text-[13px] leading-relaxed text-cocoa-faint">{footer}</div> : null}
    </section>
  );
}

export type IconTone = "peach" | "butter" | "mint" | "sky" | "berry" | "lilac" | "plum" | "ink";

const ICON_TONE: Record<IconTone, string> = {
  peach: "bg-peach text-white",
  butter: "bg-butter text-ink",
  mint: "bg-mint-deep text-white",
  sky: "bg-sky-deep text-white",
  berry: "bg-berry text-white",
  lilac: "bg-lilac-deep text-white",
  plum: "bg-plum text-cream",
  ink: "bg-ink text-cream",
};

export function RowIcon({ tone, children }: { tone: IconTone; children: ReactNode }) {
  return (
    <span
      aria-hidden
      className={
        "flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] [&>svg]:h-[18px] [&>svg]:w-[18px] " + ICON_TONE[tone]
      }
    >
      {children}
    </span>
  );
}

export function SettingsRow({
  icon,
  iconTone = "ink",
  label,
  hint,
  value,
  href,
  onClick,
  danger,
  trailing,
  chevron,
  ariaLabel,
  disabled,
}: {
  icon?: ReactNode;
  iconTone?: IconTone;
  label: ReactNode;
  hint?: ReactNode;
  value?: ReactNode;
  href?: string;
  onClick?: () => void;
  danger?: boolean;
  trailing?: ReactNode;
  /** Defaults to true for links and buttons. */
  chevron?: boolean;
  ariaLabel?: string;
  disabled?: boolean;
}) {
  const interactive = Boolean(href || onClick);
  const showChevron = chevron ?? interactive;
  const inner = (
    <>
      {icon ? <RowIcon tone={danger ? "berry" : iconTone}>{icon}</RowIcon> : null}
      <span className="min-w-0 flex-1 text-left">
        <span className={"block text-[16px] font-semibold leading-snug " + (danger ? "text-berry-deep" : "text-cocoa")}>
          {label}
        </span>
        {hint ? <span className="mt-0.5 block text-[13px] leading-snug text-cocoa-faint">{hint}</span> : null}
      </span>
      {value ? (
        <span className="max-w-[45%] shrink-0 truncate text-right text-[15px] text-cocoa-soft">{value}</span>
      ) : null}
      {trailing}
      {showChevron ? <ChevronRight aria-hidden className="h-[18px] w-[18px] shrink-0 text-cocoa-faint" /> : null}
    </>
  );
  const cls =
    "flex min-h-14 w-full items-center gap-3 px-4 py-2.5 " +
    (interactive ? "transition-colors duration-150 hover:bg-cocoa/[0.03] active:bg-cocoa/[0.06] disabled:opacity-50" : "");
  if (href) {
    return (
      <Link href={href} className={cls + " no-underline focus-visible:[outline-offset:-3px]"} aria-label={ariaLabel}>
        {inner}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cls + " focus-visible:[outline-offset:-3px]"} aria-label={ariaLabel} disabled={disabled}>
        {inner}
      </button>
    );
  }
  return <div className={cls}>{inner}</div>;
}
