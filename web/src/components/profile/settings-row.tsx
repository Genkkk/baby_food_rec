"use client";

/**
 * Me building blocks (v5 "Daylight"): the inset grouped settings pattern.
 *
 *  GroupSection  a section title, an inset grouped list (ds List surface) and
 *                an optional footnote under it.
 *  SettingsRow   one 56px+ row: neutral icon tile, label, optional hint,
 *                current value and a chevron. Renders a Link (href), a
 *                button (onClick) or a static row, always inside an <li>.
 *  RowShell      an <li> for custom row content (switches, segmented, chips).
 */

import Link from "next/link";
import { CaretRightIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { cn } from "@/components/ds";

export function GroupSection({
  title,
  ariaLabel,
  footer,
  action,
  children,
  id,
  className,
}: {
  /** Section heading. Omit for a follow-on group that belongs to the section above. */
  title?: string;
  /** Accessible name when there is no visible title. */
  ariaLabel?: string;
  footer?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  id?: string;
  className?: string;
}) {
  const headingId = title ? (id ?? "me-" + title.toLowerCase().replace(/[^a-z]+/g, "-").replace(/-+$/, "")) : undefined;
  return (
    <section
      aria-labelledby={headingId}
      aria-label={headingId ? undefined : ariaLabel}
      className={cn(title ? "mt-8 md:mt-10" : "mt-4", className)}
    >
      {title ? (
        <div className="mb-2 flex items-end justify-between gap-3 px-1">
          <h2 id={headingId} className="t-headline text-fg">
            {title}
          </h2>
          {action}
        </div>
      ) : null}
      <ul className="overflow-hidden rounded-panel bg-surface shadow-raised divide-y divide-hairline">{children}</ul>
      {footer ? <div className="t-footnote mt-2 px-4 text-fg-muted">{footer}</div> : null}
    </section>
  );
}

export type IconTone = "neutral" | "brand" | "ok" | "danger" | "warn" | "info";

const ICON_TONE: Record<IconTone, string> = {
  neutral: "bg-sunken text-fg-muted",
  brand: "bg-brand-soft text-brand-fg",
  ok: "bg-ok-soft text-ok-fg",
  danger: "bg-danger-soft text-danger",
  warn: "bg-warn-soft text-warn",
  info: "bg-info-soft text-info",
};

export function RowIcon({ tone = "neutral", children }: { tone?: IconTone; children: ReactNode }) {
  return (
    <span aria-hidden className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]", ICON_TONE[tone])}>
      {children}
    </span>
  );
}

/** An inset-list row with free-form content. */
export function RowShell({ children, className }: { children: ReactNode; className?: string }) {
  return <li className={cn("px-4 py-3.5", className)}>{children}</li>;
}

export function SettingsRow({
  icon,
  iconTone = "neutral",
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
      {icon ? <RowIcon tone={danger ? "danger" : iconTone}>{icon}</RowIcon> : null}
      <span className="min-w-0 flex-1 text-left">
        <span className={cn("t-body-strong block", danger ? "text-danger" : "text-fg")}>{label}</span>
        {hint ? <span className="t-footnote mt-0.5 block text-fg-muted">{hint}</span> : null}
      </span>
      {value ? <span className="t-callout max-w-[45%] shrink-0 truncate text-right text-fg-subtle">{value}</span> : null}
      {trailing}
      {showChevron ? <CaretRightIcon aria-hidden size={16} weight="bold" className="shrink-0 text-fg-subtle" /> : null}
    </>
  );
  const cls = cn(
    "flex min-h-14 w-full items-center gap-3 px-4 py-3",
    interactive && "transition-colors duration-150 hover:bg-fg/[0.03] active:bg-fg/[0.06] disabled:opacity-45 focus-visible:[outline-offset:-3px]",
  );
  if (href) {
    return (
      <li>
        <Link href={href} className={cls} aria-label={ariaLabel}>
          {inner}
        </Link>
      </li>
    );
  }
  if (onClick) {
    return (
      <li>
        <button type="button" onClick={onClick} className={cls} aria-label={ariaLabel} disabled={disabled}>
          {inner}
        </button>
      </li>
    );
  }
  return (
    <li>
      <div className={cls}>{inner}</div>
    </li>
  );
}
