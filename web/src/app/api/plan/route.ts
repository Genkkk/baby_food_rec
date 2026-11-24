import { NextResponse } from "next/server";
import { generatePlan, type AgentInput } from "@/lib/domain/agent";
import { llmConfigured, narratePlan } from "@/lib/domain/llm";
import { ageInMonths, isoDate } from "@/lib/domain/stages";
import type { AllergenExposure, BabyProfile, PlanHistoryEntry } from "@/lib/domain/types";

/**
 * POST /api/plan — runs the guardrailed recommendation agent server-side.
 *
 * Quota: in-memory per-device daily counter (v1; durable store in v2). The
 * free tier gets FREE_DAILY_PLANS generations/day, Pro unlimited. Client
 * displays its own copy of usage; the server counter is the backstop.
 */

export const runtime = "nodejs";

const FREE_LIMIT = 1;
// Quota is per PLANNED day, not per request day: planning tomorrow the
// evening before uses tomorrow's free plan (and the morning after shows the
// table already set).
const counters = new Map<string, number>();

function remaining(deviceId: string, planDate: string): number {
  return Math.max(0, FREE_LIMIT - (counters.get(deviceId + ":" + planDate) ?? 0));
}

function bump(deviceId: string, planDate: string): void {
  const key = deviceId + ":" + planDate;
  counters.set(key, (counters.get(key) ?? 0) + 1);
}

interface PlanBody {
  profile: BabyProfile;
  date?: string;
  history?: PlanHistoryEntry[];
  exposures?: AllergenExposure[];
  pantryFoodIds?: string[];
  slotFocus?: AgentInput["slotFocus"];
  excludeRecipeIds?: string[];
  pro?: boolean; // client asserts active entitlement; server re-checks in v2
}

export async function POST(req: Request) {
  let body: PlanBody;
  try {
    body = (await req.json()) as PlanBody;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  if (!body?.profile?.birthDate || typeof body.profile.birthDate !== "string") {
    return NextResponse.json({ error: "profile_required" }, { status: 400 });
  }

  // US-04: solids guidance starts ~6 months; under 4 months we refuse to plan
  // at all — education screen instead (WHO/AAP-aligned), enforced server-side.
  const babyAge = ageInMonths(body.profile.birthDate);
  if (babyAge < 4) {
    return NextResponse.json(
      {
        error: "too_young_for_solids",
        message:
          "Solids start around 6 months (WHO/AAP). No meal plans before 4 months — showing readiness guidance instead.",
        ageMonths: babyAge,
      },
      { status: 422 },
    );
  }

  const deviceId = req.headers.get("x-device-id") ?? "anonymous";
  const date = body.date && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : isoDate();

  // Swap calls (slotFocus) are cheap personalization, not new generations —
  // they only count against the free quota when the day's plan is missing.
  const isSwap = body.slotFocus != null;
  if (!isSwap && !body.pro && remaining(deviceId, date) <= 0) {
    // US-36: graceful quota wall with a reset hint (UTC day boundary).
    const resetAt = new Date();
    resetAt.setUTCDate(resetAt.getUTCDate() + 1);
    resetAt.setUTCHours(0, 0, 0, 0);
    return NextResponse.json(
      {
        error: "quota_exhausted",
        message: "Free plan generations are used up for today.",
        upgradeUrl: "/pricing",
        remainingToday: 0,
        resetAt: resetAt.toISOString(),
      },
      { status: 429, headers: { "X-RateLimit-Reset": String(Math.floor(resetAt.getTime() / 1000)) } },
    );
  }

  const input: AgentInput = {
    profile: body.profile,
    date,
    history: Array.isArray(body.history) ? body.history.slice(0, 200) : [],
    exposures: Array.isArray(body.exposures) ? body.exposures : [],
    pantryFoodIds: Array.isArray(body.pantryFoodIds) ? body.pantryFoodIds : undefined,
    slotFocus: body.slotFocus ?? null,
    excludeRecipeIds: body.excludeRecipeIds,
  };

  let { plan, guardrailNotes } = generatePlan(input);

  // Optional LLM narration — guarded to words-only; picks and safety notes
  // can never change (see llm.ts contract). Falls back silently.
  if (llmConfigured()) {
    plan = await narratePlan(plan, {
      babyName: input.profile.name,
      ageMonths: ageInMonths(input.profile.birthDate, new Date(date + "T12:00:00Z")),
    });
  }

  if (!isSwap) bump(deviceId, date);

  return NextResponse.json({
    plan,
    guardrailNotes,
    remainingToday: body.pro ? null : remaining(deviceId, date),
  });
}
