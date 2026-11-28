import type { Metadata } from "next";
import { ShareExpired, SharedTable, possessive } from "@/components/share/shared-table";
import { getShareAsync } from "@/lib/share-store";

/**
 * /s/<token>: the public, read-only shared table (TT-06) for partners,
 * daycare staff and grandparents. Outside the (app) group on purpose: no tab
 * bar, no Pip chat, no account, just a light logo header, the meals, how to
 * make them, the safety lines and who to call. Printable. Rendered on the
 * server from the stored snapshot; unknown and expired links get a kind note.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ host?: string }>;
};

export async function generateMetadata({ params }: Pick<RouteContext, "params">): Promise<Metadata> {
  const { token } = await params;
  const rec = await getShareAsync(token);
  const name = rec?.snapshot.babyName?.trim();
  return {
    title: name ? possessive(name) + " table" : rec ? rec.snapshot.title : "Shared table",
    description: "A read-only TinyTable meal plan: what's on the table, when, and how to make it.",
    robots: { index: false, follow: false },
  };
}

export default async function SharedTablePage({ params, searchParams }: RouteContext) {
  const [{ token }, query] = await Promise.all([params, searchParams]);
  const rec = await getShareAsync(token);
  if (!rec) return <ShareExpired />;
  return (
    <SharedTable
      snapshot={rec.snapshot}
      expiresAt={rec.expiresAt}
      createdAt={rec.createdAt}
      host={query.host === "1"}
    />
  );
}
