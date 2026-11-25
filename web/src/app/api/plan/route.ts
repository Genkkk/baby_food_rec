import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { generatePlan, type AgentInput } from "@/lib/domain/agent";
import { llmConfigured, narratePlan } from "@/lib/domain/llm";
import { ageInMonths, isoDate } from "@/lib/domain/stages";
import type { AllergenExposure, BabyProfile, PlanHistoryEntry } from "@/lib/domain/types";

/**
 * POST /api/plan — runs the guardrailed recommendation agent server-side.
 *
 * Quota (free tier): one generation per PLANNED day and two swaps per plan,
 * counted per device in a small JSON file so it survives deploys (TT-14).
 * Pro (client-asserted until accounts exist) is unlimited. Swaps are cheap
 * personalization, not generations, so they have their own counter.
 */

export const runtime = "nodejs";

const FREE_GENERATIONS = 1;
const FREE_SWAPS = 2;
const FILE = process.env.TINYTABLE_QUOTA_FILE ?? path.join(process.cwd(), ".data", "quota.json");

interface QuotaDoc {
  gen: Record<string, number>;
  swaps: Record<string, number>;
}

function readQuota(): QuotaDoc {
  try {
    const parsed = JSON.parse(fs.readFileSync(FILE, "utf8")) as Partial<QuotaDoc>;
    return { gen: parsed.gen ?? {}, swaps: parsed.swaps ?? {} };
  } catch {
    return { gen: {}, swaps: {} };
  }
}

function writeQuota(doc: QuotaDoc): void {
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(doc));
  } catch {
    /* read-only filesystem: quota stays advisory for this process */
  }
}

interface PlanBody {
  profile: BabyProfile;
  date?: string;
  history?: PlanHistoryEntry[];
  exposures?: AllergenExposure[];
  pantryFoodIds?: string[];
  slotFocus?: AgentInput["slotFocus"];
  excludeRecipeIds?: string[];
  timeBudgetMin?: number;
  textureStep?: 1 | 2 | 3;
  mode?: "sick" | "travel";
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

  // Solids guidance starts ~6 months; under 4 months we refuse to plan at
  // all — education screen instead (WHO/AAP-aligned), enforced server-side.
  const babyAge = ageInMonths(body.profile.birthDate);
  if (babyAge < 4) {
    return NextResponse.json(
      {
        error: "too_young_for_solids",
        message: "Solids start around 6 months (WHO/AAP). No meal plans before 4 months — showing readiness guidance instead.",
        ageMonths: babyAge,
      },
      { status: 422 },
    );
  }

  const deviceId = req.headers.get("x-device-id") ?? "anonymous";
  const date = body.date && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : isoDate();
  const quota = readQuota();
  const genKey = deviceId + ":" + date;
  const swapKey = genKey;
  const isSwap = body.slotFocus != null;

  const resetAt = new Date(date + "T00:00:00Z");
  resetAt.setUTCDate(resetAt.getUTCDate() + 1);

  if (!body.pro) {
    if (!isSwap && (quota.gen[genKey] ?? 0) >= FREE_GENERATIONS) {
      return NextResponse.json(
        {
          error: "quota_exhausted",
          message: "Free plan generations are used up for this day.",
          upgradeUrl: "/pricing",
          remainingToday: 0,
          resetAt: resetAt.toISOString(),
        },
        { status: 429, headers: { "X-RateLimit-Reset": String(Math.floor(resetAt.getTime() / 1000)) } },
      );
    }
    if (isSwap && (quota.swaps[swapKey] ?? 0) >= FREE_SWAPS) {
      return NextResponse.json(
        {
          error: "swap_quota_exhausted",
          message: "Free plan swaps are used up for this day (2 per plan).",
          upgradeUrl: "/pricing",
          remainingToday: 0,
          resetAt: resetAt.toISOString(),
        },
        { status: 403, headers: { "X-RateLimit-Reset": String(Math.floor(resetAt.getTime() / 1000)) } },
      );
    }
  }

  const input: AgentInput = {
    profile: body.profile,
    date,
    history: Array.isArray(body.history) ? body.history.slice(0, 200) : [],
    exposures: Array.isArray(body.exposures) ? body.exposures : [],
    pantryFoodIds: Array.isArray(body.pantryFoodIds) ? body.pantryFoodIds : undefined,
    slotFocus: body.slotFocus ?? null,
    excludeRecipeIds: body.excludeRecipeIds,
    timeBudgetMin: typeof body.timeBudgetMin === "number" ? body.timeBudgetMin : undefined,
    textureStep: body.textureStep ?? body.profile.textureStep,
    mode: body.mode,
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

  // Count after a successful generation/swap.
  const after = readQuota();
  if (!isSwap) after.gen[genKey] = (after.gen[genKey] ?? 0) + 1;
  else after.swaps[swapKey] = (after.swaps[swapKey] ?? 0) + 1;
  writeQuota(after);

  return NextResponse.json({
    plan,
    guardrailNotes,
    remainingToday: body.pro ? null : Math.max(0, FREE_GENERATIONS - (after.gen[genKey] ?? 0)),
    swapsLeft: body.pro ? null : Math.max(0, FREE_SWAPS - (after.swaps[swapKey] ?? 0)),
  });
}
