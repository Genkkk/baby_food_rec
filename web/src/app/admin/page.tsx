import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AnalyticsDashboard } from "@/components/analytics/dashboard";
import { adminKeyOk } from "@/lib/server/analytics";
import { analyticsBackend, loadDashboard } from "@/lib/server/analytics-store";

/**
 * Owner usage dashboard: /admin?key=<TINYTABLE_ADMIN_KEY>.
 * Without a valid key it is a plain 404 (no hint that the page exists).
 * Outside production with no key configured, ?key=dev opens it.
 */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = {
  title: "Usage",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default async function AdminPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const key = typeof params.key === "string" ? params.key : null;
  if (!adminKeyOk(key)) notFound();
  const data = await loadDashboard(new Date(), 30);
  return <AnalyticsDashboard data={data} backend={analyticsBackend()} />;
}
