import { AirplaneTiltIcon, CalendarDotsIcon, GraduationCapIcon, StairsIcon, StethoscopeIcon, ThermometerIcon } from "@phosphor-icons/react/dist/ssr";
import type { ReactNode } from "react";
import { Panel } from "@/components/ds";
import type { AppMode } from "@/lib/domain/types";

export type MomentKind = "visit" | "graduation" | "ladder" | "mode";

function MomentIcon({ kind, mode }: { kind: MomentKind; mode?: AppMode | null }) {
  const p = { size: 22, weight: "fill" as const, "aria-hidden": true };
  if (kind === "visit") return <StethoscopeIcon {...p} />;
  if (kind === "graduation") return <GraduationCapIcon {...p} />;
  if (kind === "ladder") return <StairsIcon {...p} />;
  if (mode === "sick") return <ThermometerIcon {...p} />;
  if (mode === "travel") return <AirplaneTiltIcon {...p} />;
  return <CalendarDotsIcon {...p} />;
}

/**
 * The one shape every health moment shares: a quiet surface panel with a
 * small icon, the title, the body, optional extra content and a row of
 * actions. One of these is on screen at a time; HealthMoments decides which.
 * Moments are secondary content on Today, so actions are tonal/plain, never
 * the view's primary button.
 */
export function MomentShell({
  kind,
  mode,
  badge,
  title,
  body,
  children,
  actions,
}: {
  kind: MomentKind;
  /** For kind="mode": which mode is on (picks the icon). */
  mode?: AppMode | null;
  badge?: ReactNode;
  title: string;
  body: ReactNode;
  children?: ReactNode;
  actions: ReactNode;
}) {
  return (
    <Panel as="section" data-health-moment={kind} aria-label={title}>
      <div className="flex items-start gap-3">
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
          <MomentIcon kind={kind} mode={mode} />
        </span>
        <div className="min-w-0 flex-1">
          {badge ? <div className="mb-1.5">{badge}</div> : null}
          <h2 className="t-body-strong text-fg">{title}</h2>
          <div className="t-callout mt-1 text-fg-muted">{body}</div>
        </div>
      </div>
      {children}
      <div className="mt-4 flex flex-wrap items-center gap-2">{actions}</div>
    </Panel>
  );
}
