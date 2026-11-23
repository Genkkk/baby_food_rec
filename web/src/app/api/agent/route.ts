import { NextResponse } from "next/server";
import {
  narrateAgentTurn,
  parseAgentIntentFallback,
  parseAgentIntentWithLLM,
  resolveAgentTurn,
} from "@/lib/domain/agent_intents";
import type {
  AllergenExposure,
  BabyProfile,
  DayPlan,
  MealLog,
  PlanHistoryEntry,
} from "@/lib/domain/types";

/**
 * POST /api/agent — Pip's one endpoint.
 *
 * The LLM parses intent only (keyword fallback when no key). The
 * deterministic resolver picks actions; the model may then narrate. The
 * client applies actions to local state — the model never picks recipes,
 * never bypasses a redline, and reactions always require confirmation.
 */

export const runtime = "nodejs";

interface Body {
  text: string;
  profile: BabyProfile;
  plan?: DayPlan | null;
  history?: PlanHistoryEntry[];
  exposures?: AllergenExposure[];
  logs?: MealLog[];
  pantryFoodIds?: string[];
}

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  if (!body?.text || typeof body.text !== "string" || body.text.trim().length === 0) {
    return NextResponse.json({ error: "text_required" }, { status: 400 });
  }
  if (!body?.profile?.birthDate) {
    return NextResponse.json({ error: "profile_required" }, { status: 400 });
  }

  const parsed = await parseAgentIntentWithLLM(body.text);
  const intent = parsed ?? parseAgentIntentFallback(body.text);

  const reply = resolveAgentTurn(
    {
      text: body.text,
      profile: body.profile,
      plan: body.plan ?? null,
      history: Array.isArray(body.history) ? body.history.slice(0, 400) : [],
      exposures: Array.isArray(body.exposures) ? body.exposures : [],
      logs: Array.isArray(body.logs) ? body.logs.slice(0, 500) : [],
      pantryFoodIds: Array.isArray(body.pantryFoodIds) ? body.pantryFoodIds : [],
    },
    intent,
  );

  const message = await narrateAgentTurn(reply, body.text);

  return NextResponse.json({
    ...reply,
    message,
    parsedBy: parsed ? "llm" : "fallback",
    intent: { kind: intent.kind },
  });
}
