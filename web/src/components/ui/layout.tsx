import type { ReactNode } from "react";

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2 mt-6 flex items-center justify-between gap-3 first:mt-0">
      <h2 className="font-display text-[17px] font-bold tracking-tight text-cocoa">{children}</h2>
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
    <div className="flex flex-col items-center gap-3 rounded-card border-2 border-dashed border-line-strong bg-paper/60 px-6 py-10 text-center">
      {art ? <div className="text-cocoa-faint">{art}</div> : null}
      <div>
        <p className="font-display text-[18px] font-bold text-cocoa">{title}</p>
        {body ? <p className="mx-auto mt-1 max-w-sm text-[13px] leading-relaxed text-cocoa-soft">{body}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Stack({ children, gap = "gap-3", className = "" }: { children: ReactNode; gap?: string; className?: string }) {
  return <div className={"flex flex-col " + gap + (className ? " " + className : "")}>{children}</div>;
}

export function Row({ children, gap = "gap-2", className = "" }: { children: ReactNode; gap?: string; className?: string }) {
  return <div className={"flex flex-wrap items-center " + gap + (className ? " " + className : "")}>{children}</div>;
}
