/**
 * TodayHeader: the large-title header (spec v5 §5). The date as the
 * overline, a "Good morning, Mia" greeting as the title, and one quiet line
 * about the day beneath (passed in as `subtitle`).
 */

"use client";

import type { ReactNode } from "react";
import { PageHeader } from "@/components/ds";
import { useApp } from "@/lib/app-state";
import { ageInMonths, stageForAge } from "@/lib/domain/stages";
import { localIsoDate } from "@/lib/domain/tracking";
import { formatDateLong } from "@/lib/format";

/** "Good morning" style greeting for the local hour. */
export function greeting(hour: number): string {
  if (hour < 4) return "Hi";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function TodayHeader({ subtitle, actions }: { subtitle?: ReactNode; actions?: ReactNode }) {
  const { state } = useApp();
  const profile = state.profile;
  if (!profile) return null;

  const now = new Date();
  const stage = stageForAge(ageInMonths(profile.birthDate, now));
  const name = profile.name?.trim();

  return (
    <PageHeader
      overline={
        <>
          {formatDateLong(localIsoDate(now))}
          {stage ? <span> · Stage {stage.id}</span> : null}
        </>
      }
      title={name ? `${greeting(now.getHours())}, ${name}` : greeting(now.getHours())}
      subtitle={subtitle}
      actions={actions}
      className="pb-4"
    />
  );
}
