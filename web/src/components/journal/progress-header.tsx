"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { PageHeader, Segmented, Skeleton } from "@/components/ds";

/**
 * The Progress tab is one destination with two views: Meals (/journal) and
 * Allergens (/allergens). Both routes share this large-title header and a
 * Segmented switch that navigates between them, so the two pages read as
 * one place with a toggle rather than two unrelated screens.
 */
export type ProgressView = "meals" | "allergens";

const HREF: Record<ProgressView, string> = { meals: "/journal", allergens: "/allergens" };

export function ProgressHeader({ view, overline, actions }: { view: ProgressView; overline?: ReactNode; actions?: ReactNode }) {
  const router = useRouter();
  const other: ProgressView = view === "meals" ? "allergens" : "meals";

  // Warm the other view so the switch feels like a tab, not a page load.
  useEffect(() => {
    router.prefetch?.(HREF[other]);
  }, [router, other]);

  return (
    <div className="pb-2">
      <PageHeader overline={overline} title="Progress" actions={actions} className="pb-4" />
      <Segmented<ProgressView>
        label="Progress view"
        value={view}
        onChange={(v) => {
          if (v !== view) router.push(HREF[v]);
        }}
        options={[
          { value: "meals", label: "Meals" },
          { value: "allergens", label: "Allergens" },
        ]}
        className="md:max-w-xs"
      />
    </div>
  );
}

/** Shape-matched loading state shared by both Progress views. */
export function ProgressSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading progress">
      <div className="pb-4 pt-2">
        <Skeleton className="h-3.5 w-36" />
        <Skeleton className="mt-2 h-8 w-40" />
      </div>
      <Skeleton className="h-12 w-full rounded-full md:max-w-xs" />
      <Skeleton className="mt-6 h-44 w-full rounded-panel" />
      <Skeleton className="mt-8 h-6 w-32" />
      <Skeleton className="mt-3 h-64 w-full rounded-panel" />
    </div>
  );
}
