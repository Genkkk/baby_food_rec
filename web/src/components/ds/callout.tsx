import { InfoIcon, ShieldCheckIcon, WarningIcon, WarningOctagonIcon } from "@phosphor-icons/react/dist/ssr";
import type { ReactNode } from "react";
import { cn } from "./cn";

/**
 * Callout: inline, contextual messages. Safety copy goes here VERBATIM; it is
 * never shortened, rephrased, or styled as cute.
 *
 *  safe    brand: "screened", "cleared"
 *  info    neutral guidance
 *  warn    caution (choking shape, observe for reactions)
 *  danger  reactions and emergencies (role=alert)
 */
export type CalloutTone = "safe" | "info" | "warn" | "danger";

const STYLE: Record<CalloutTone, { box: string; icon: string }> = {
  safe: { box: "bg-brand-soft text-brand-fg", icon: "text-brand" },
  info: { box: "bg-info-soft text-fg", icon: "text-info" },
  warn: { box: "bg-warn-soft text-fg", icon: "text-warn" },
  danger: { box: "bg-danger-soft text-fg", icon: "text-danger" },
};

function DefaultIcon({ tone }: { tone: CalloutTone }) {
  const p = { size: 20, weight: "fill" as const, "aria-hidden": true };
  if (tone === "safe") return <ShieldCheckIcon {...p} />;
  if (tone === "warn") return <WarningIcon {...p} />;
  if (tone === "danger") return <WarningOctagonIcon {...p} />;
  return <InfoIcon {...p} />;
}

export function Callout({
  tone = "info",
  title,
  children,
  icon,
  action,
  className,
}: {
  tone?: CalloutTone;
  title?: ReactNode;
  children?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  const s = STYLE[tone];
  return (
    <div role={tone === "danger" ? "alert" : undefined} className={cn("flex gap-3 rounded-panel px-4 py-3.5", s.box, className)}>
      <span className={cn("mt-px shrink-0", s.icon)}>{icon ?? <DefaultIcon tone={tone} />}</span>
      <div className="min-w-0 flex-1">
        {title ? <p className="t-body-strong">{title}</p> : null}
        {children ? <div className={cn("t-callout", title ? "mt-0.5 text-fg-muted" : "")}>{children}</div> : null}
        {action ? <div className="mt-3 flex flex-wrap gap-2">{action}</div> : null}
      </div>
    </div>
  );
}
