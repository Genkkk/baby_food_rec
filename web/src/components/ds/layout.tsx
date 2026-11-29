import Link from "next/link";
import { CaretRightIcon } from "@phosphor-icons/react/dist/ssr";
import type { ElementType, HTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

/* ------------------------------------------------------------------ *
 * Page structure
 * ------------------------------------------------------------------ */

/**
 * Large-title page header (iOS pattern): optional overline (one short line of
 * context such as a date or the baby's age, sentence case, NOT an uppercase
 * eyebrow), the title, an optional one-line subtitle, and up to two actions.
 */
export function PageHeader({
  title,
  overline,
  subtitle,
  actions,
  className,
  as: As = "h1",
}: {
  title: ReactNode;
  overline?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  className?: string;
  as?: "h1" | "h2";
}) {
  return (
    <header className={cn("flex items-end justify-between gap-4 pb-5 pt-2", className)}>
      <div className="min-w-0">
        {overline ? <p className="t-footnote mb-1 text-fg-subtle">{overline}</p> : null}
        <As className="t-title text-fg md:text-[2rem]">{title}</As>
        {subtitle ? <p className="t-callout mt-1.5 max-w-[60ch] text-fg-muted">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-1">{actions}</div> : null}
    </header>
  );
}

/** Section heading with an optional trailing text action ("See all"). */
export function SectionHeader({
  title,
  action,
  description,
  id,
  className,
}: {
  title: ReactNode;
  action?: { label: string; href?: string; onClick?: () => void };
  description?: ReactNode;
  id?: string;
  className?: string;
}) {
  return (
    <div className={cn("mb-3 flex items-end justify-between gap-3", className)}>
      <div className="min-w-0">
        <h2 id={id} className="t-headline text-fg">
          {title}
        </h2>
        {description ? <p className="t-footnote mt-0.5 text-fg-subtle">{description}</p> : null}
      </div>
      {action ? (
        action.href ? (
          <Link href={action.href} className="t-footnote -my-2 inline-flex min-h-11 shrink-0 items-center font-semibold text-brand-fg hover:underline">
            {action.label}
          </Link>
        ) : (
          <button type="button" onClick={action.onClick} className="t-footnote -my-2 inline-flex min-h-11 shrink-0 items-center font-semibold text-brand-fg hover:underline">
            {action.label}
          </button>
        )
      ) : null}
    </div>
  );
}

/** Vertical rhythm between page sections (32px mobile, 40px desktop). */
export function Section({ className, children, ...rest }: HTMLAttributes<HTMLElement>) {
  return (
    <section className={cn("mt-8 md:mt-10", className)} {...rest}>
      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ *
 * Surfaces
 * ------------------------------------------------------------------ */

export type PanelTone = "surface" | "brand" | "warn" | "danger" | "info" | "sunken" | "breakfast" | "lunch" | "snack" | "dinner";

const TONE: Record<PanelTone, string> = {
  surface: "bg-surface shadow-raised",
  sunken: "bg-sunken",
  brand: "bg-brand-soft text-brand-fg",
  warn: "bg-warn-soft",
  danger: "bg-danger-soft",
  info: "bg-info-soft",
  breakfast: "bg-breakfast-soft",
  lunch: "bg-lunch-soft",
  snack: "bg-snack-soft",
  dinner: "bg-dinner-soft",
};

/**
 * Panel: the only "card". Use it when elevation means something (a thing you
 * act on). Group related rows with <List>, and plain content with spacing.
 */
export function Panel({
  tone = "surface",
  padded = true,
  as: As = "div",
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLElement> & { tone?: PanelTone; padded?: boolean; as?: ElementType }) {
  return (
    <As className={cn("rounded-panel", TONE[tone], padded && "p-4 md:p-5", className)} {...rest}>
      {children}
    </As>
  );
}

/* ------------------------------------------------------------------ *
 * Inset grouped list (iOS Settings pattern)
 * ------------------------------------------------------------------ */

export function List({ className, children, label, ...rest }: HTMLAttributes<HTMLUListElement> & { label?: string }) {
  return (
    <ul
      aria-label={label}
      className={cn("overflow-hidden rounded-panel bg-surface shadow-raised divide-y divide-hairline", className)}
      {...rest}
    >
      {children}
    </ul>
  );
}

interface ListItemProps {
  /** Leading visual: an icon (20px), avatar or small art (max 48px). */
  leading?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Trailing value, badge, switch or button. A chevron is added for links automatically. */
  trailing?: ReactNode;
  href?: string;
  onClick?: () => void;
  /** Extra accessible name when the visible title is not enough. */
  ariaLabel?: string;
  className?: string;
  destructive?: boolean;
}

function Chevron() {
  return <CaretRightIcon aria-hidden size={16} weight="bold" className="shrink-0 text-fg-subtle" />;
}

/** One row. Min 56px tall, full-row hit target when interactive. */
export function ListItem({ leading, title, subtitle, trailing, href, onClick, ariaLabel, className, destructive }: ListItemProps) {
  const body = (
    <>
      {leading ? <span className="flex shrink-0 items-center justify-center text-fg-muted">{leading}</span> : null}
      <span className="min-w-0 flex-1">
        <span className={cn("t-body-strong block", destructive ? "text-danger" : "text-fg")}>{title}</span>
        {subtitle ? <span className="t-footnote mt-0.5 block text-fg-subtle">{subtitle}</span> : null}
      </span>
      {trailing ? <span className="flex shrink-0 items-center gap-2 text-fg-muted">{trailing}</span> : null}
      {href ? <Chevron /> : null}
    </>
  );
  const rowCls = "flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left";
  const interactive = "transition-colors duration-150 hover:bg-fg/[0.03] active:bg-fg/[0.06]";
  return (
    <li className={className}>
      {href ? (
        <Link href={href} aria-label={ariaLabel} className={cn(rowCls, interactive)}>
          {body}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} aria-label={ariaLabel} className={cn(rowCls, interactive)}>
          {body}
        </button>
      ) : (
        <div className={rowCls}>{body}</div>
      )}
    </li>
  );
}

/* ------------------------------------------------------------------ *
 * Empty state
 * ------------------------------------------------------------------ */

export function EmptyState({
  art,
  title,
  body,
  action,
  className,
}: {
  art?: ReactNode;
  title: ReactNode;
  body?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-12 text-center", className)}>
      {art ? <div className="mb-4">{art}</div> : null}
      <h2 className="t-headline text-fg">{title}</h2>
      {body ? <p className="t-callout mt-2 max-w-[38ch] text-fg-muted">{body}</p> : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Skeleton
 * ------------------------------------------------------------------ */

/** Shape-matched loading placeholder. Give it the final element's size. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "block rounded-control bg-sunken bg-[linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.55)_50%,transparent_100%)] bg-[length:200%_100%] motion-safe:animate-shimmer",
        className,
      )}
    />
  );
}

/* ------------------------------------------------------------------ *
 * Stat
 * ------------------------------------------------------------------ */

/** One number with a label. Numbers are tabular. */
export function Stat({ value, label, className }: { value: ReactNode; label: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="tabular font-heading text-[1.75rem] font-semibold leading-none tracking-tight text-fg">{value}</p>
      <p className="t-footnote mt-1.5 text-fg-subtle">{label}</p>
    </div>
  );
}
