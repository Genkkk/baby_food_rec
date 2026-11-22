import type { DayPlan } from "./types";

/**
 * Optional LLM narration layer.
 *
 * The recommendation agent is deterministic and fully functional without an
 * LLM: rules → scoring → guardrail produce both picks and parent-readable
 * reasons. When TINYTABLE_LLM_KEY is configured, this module may rewrite the
 * *narration* (reasons + summary) with a model for extra warmth — under a
 * strict contract:
 *
 *   1. Picks NEVER change — recipe ids are validated against the plan.
 *   2. Safety notes are appended verbatim, never reworded or dropped.
 *   3. On any failure (missing key, timeout, malformed JSON), the
 *      deterministic narration is used as-is.
 *
 * That keeps the "rules run first, AI runs second" guarantee intact.
 */

export interface LlmConfig {
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  timeoutMs?: number;
}

export function llmConfigured(env: Record<string, string | undefined> = {}): boolean {
  const key = env.TINYTABLE_LLM_KEY ?? process.env?.TINYTABLE_LLM_KEY;
  return typeof key === "string" && key.length > 0;
}

interface NarrationChoice {
  slot: string;
  recipeId: string;
  reason: string;
}

export async function narratePlan(
  plan: DayPlan,
  ctx: { babyName: string; ageMonths: number },
  config: LlmConfig = {},
): Promise<DayPlan> {
  const apiKey = config.apiKey ?? process.env?.TINYTABLE_LLM_KEY;
  if (!apiKey) return plan;

  const baseUrl = config.baseUrl ?? process.env?.TINYTABLE_LLM_BASE_URL ?? "https://api.openai.com/v1";
  const model = config.model ?? process.env?.TINYTABLE_LLM_MODEL ?? "gpt-4o-mini";
  const timeoutMs = config.timeoutMs ?? 6000;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const picks = Object.entries(plan.meals).filter(([, v]) => v != null);
    const payload = picks.map(([slot, p]) => ({
      slot,
      recipeId: p!.recipeId,
      currentReason: p!.reason,
    }));
    const res = await fetch(baseUrl.replace(/\/$/, "") + "/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + apiKey,
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        messages: [
          {
            role: "system",
            content:
              'You rewrite meal-plan reasons for a baby food app. Warm, specific, under 25 words each. Never give medical advice. Never change recipe ids. Return strict JSON: {"choices":[{"slot":string,"recipeId":string,"reason":string}],"summary":string}. Summary under 20 words.',
          },
          {
            role: "user",
            content: JSON.stringify({ baby: ctx, plan: payload }),
          },
        ],
        response_format: { type: "json_object" },
      }),
    });
    if (!res.ok) return plan;
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const content = data.choices?.[0]?.message?.content;
    if (!content) return plan;
    const parsed = JSON.parse(content) as {
      choices?: NarrationChoice[];
      summary?: string;
    };
    if (!Array.isArray(parsed.choices)) return plan;

    // Guardrail: only accept reasons for recipes already in the plan; keep
    // safety notes verbatim.
    const bySlot = new Map(picks.map(([slot, p]) => [slot, p!]));
    const meals = { ...plan.meals };
    for (const c of parsed.choices) {
      const slot = c.slot as keyof typeof meals;
      const existing = bySlot.get(c.slot);
      if (!existing || c.recipeId !== existing.recipeId) continue;
      if (typeof c.reason !== "string" || c.reason.length === 0 || c.reason.length > 200) continue;
      meals[slot] = { ...existing, reason: c.reason };
    }
    const summary =
      typeof parsed.summary === "string" && parsed.summary.length > 0 && parsed.summary.length < 160
        ? parsed.summary
        : plan.summary;
    return { ...plan, meals, summary };
  } catch {
    return plan; // deterministic fallback
  } finally {
    clearTimeout(timer);
  }
}
