import { NextResponse } from "next/server";
import { applyIntent, narrateAdjust, parseIntentFallback, parseIntentWithLLM, type AdjustIntent,
} from "@/lib/domain/adjust";
import type { AllergenExposure, BabyProfile, DayPlan, PlanHistoryEntry,
} from "@/lib/domain/types";

/**
 * POST /api/adjust, conversational plan adjustment.
 *
 * The LLM parses intent only. Picks are always chosen by the deterministic
 * engine inside the safety-filtered pool (see adjust.ts contract). When no
 * key is configured, a keyword parser yields the same intent shape.
 */ export const runtime = "nodejs"; interface Body { text: string; profile: BabyProfile; plan: DayPlan; history?: PlanHistoryEntry[]; exposures?: AllergenExposure[];
} export async function POST(req: Request) { let body: Body; try { body = (await req.json()) as Body;
  } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  } if (!body?.text || typeof body.text !== "string" || body.text.trim().length === 0) { return NextResponse.json({ error: "text_required" }, { status: 400 });
  } if (!body?.profile?.birthDate || !body?.plan?.date) { return NextResponse.json({ error: "profile_and_plan_required" }, { status: 400 });
  } const parsed = await parseIntentWithLLM(body.text); const intent: AdjustIntent = parsed ?? parseIntentFallback(body.text); const engine = applyIntent(
    { text: body.text, profile: body.profile, plan: body.plan, history: Array.isArray(body.history) ? body.history.slice(0, 200) : [], exposures: Array.isArray(body.exposures) ? body.exposures : [],
    }, intent,
  ); const message = await narrateAdjust(engine.message, intent); return NextResponse.json({ intent: { kind: intent.kind, slot: "slot" in intent ? intent.slot ?? null : null }, parsedBy: parsed ? "llm" : "fallback",...engine, message,
  });
}
