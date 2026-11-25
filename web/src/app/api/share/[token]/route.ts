import { NextResponse } from "next/server";
import { getShareAsync } from "@/lib/share-store";

/**
 * GET /api/share/<token> — the snapshot behind a link, or 404 when the link
 * is unknown or past its 7 days. Read-only; nothing here can modify a share.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const rec = await getShareAsync(token);
  if (!rec) {
    return NextResponse.json(
      { error: "not_found", message: "This link has expired or never existed." },
      { status: 404, headers: NO_STORE },
    );
  }
  return NextResponse.json(
    { snapshot: rec.snapshot, createdAt: rec.createdAt, expiresAt: rec.expiresAt },
    { headers: NO_STORE },
  );
}
