import type { ReactNode } from "react";

/** Small uppercase label above a title ("UP NEXT · 12:30"). */
export function Kicker({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={"kicker text-cocoa-faint " + className}>{children}</p>;
}

/** iOS-style large page title with an optional kicker and trailing action. */
export function PageTitle({
  children,
  kicker,
  action,
  sub,
}: {
  children: ReactNode;
  kicker?: ReactNode;
  action?: ReactNode;
  sub?: ReactNode;
}) {
  return (
    <header className="mb-5 mt-2 flex items-end justify-between gap-3">
      <div className="min-w-0">
        {kicker ? <Kicker className="mb-1">{kicker}</Kicker> : null}
        <h1 className="font-display text-[34px] font-extrabold leading-[1.02] text-cocoa">{children}</h1>
        {sub ? <p className="mt-1.5 text-[15px] leading-snug text-cocoa-soft">{sub}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}

export function SectionTitle({ children, action, kicker }: { children: ReactNode; action?: ReactNode; kicker?: ReactNode }) {
  return (
    <div className="mb-3 mt-9 flex items-end justify-between gap-3 first:mt-0">
      <div className="min-w-0">
        {kicker ? <Kicker className="mb-0.5">{kicker}</Kicker> : null}
        <h2 className="font-display text-[22px] font-bold leading-tight text-cocoa">{children}</h2>
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  art,
  title,
  body,
  action,
}: {
  art?: ReactNode;
  title: ReactNode;
  body?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-card bg-cream-deep/60 px-6 py-12 text-center">
      {art ? <div className="text-cocoa-faint">{art}</div> : null}
      <div>
        <p className="font-display text-[22px] font-bold leading-tight text-cocoa">{title}</p>
        {body ? <p className="mx-auto mt-2 max-w-sm text-[14px] leading-relaxed text-cocoa-soft">{body}</p> : null}
      </div>
      {action}
    </div>
  );
}

/** Inset-grouped list (iOS settings pattern): rows separated by hairlines inside one surface. */
export function Group({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={"divide-y divide-line overflow-hidden rounded-card bg-paper shadow-card " + className}>{children}</div>
  );
}

export function Stack({ children, gap = "gap-3", className = "" }: { children: ReactNode; gap?: string; className?: string }) {
  return <div className={"flex flex-col " + gap + (className ? " " + className : "")}>{children}</div>;
}

export function Row({ children, gap = "gap-2", className = "" }: { children: ReactNode; gap?: string; className?: string }) {
  return <div className={"flex flex-wrap items-center " + gap + (className ? " " + className : "")}>{children}</div>;
}
