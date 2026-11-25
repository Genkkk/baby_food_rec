import type { ReactNode } from "react";
import type { PipMood } from "@/lib/domain/types";
import { Card, CardTitle } from "@/components/ui";
import { Pip } from "@/components/pip/pip";

export type MomentKind = "visit" | "graduation" | "ladder" | "mode";

/**
 * The one shape every health moment shares (brief `7: answer first, one
 * card, Pip in the mood the moment calls for). One of these is on screen
 * at a time — HealthMoments decides which.
 */
export function MomentShell({
  kind,
  tone,
  mood,
  sticker,
  title,
  body,
  children,
  actions,
}: {
  kind: MomentKind;
  tone: "paper" | "butter" | "peach" | "mint" | "sky" | "berry" | "lilac" | "cream";
  mood: PipMood;
  sticker?: ReactNode;
  title: string;
  body: ReactNode;
  children?: ReactNode;
  actions: ReactNode;
}) {
  return (
    <Card tone={tone} className="relative p-4" data-health-moment={kind}>
      <div className="flex items-start gap-3">
        <div className="shrink-0">
          <Pip mood={mood} size={52} />
        </div>
        <div className="min-w-0 flex-1">
          {sticker ? <div className="mb-1">{sticker}</div> : null}
          <CardTitle>{title}</CardTitle>
          <div className="mt-1 text-[14px] leading-relaxed text-cocoa">{body}</div>
          {children}
          <div className="mt-3 flex flex-wrap items-center gap-2">{actions}</div>
        </div>
      </div>
    </Card>
  );
}
