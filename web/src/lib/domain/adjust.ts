import { RECIPES } from "@/data/recipes";
import { foodIndex } from "@/data/foods";
import { checkRecipe, introducedAllergens } from "./safety";
import { stageForAge } from "./stages";
import type {
  AllergenExposure,
  AllergenGroup,
  BabyProfile,
  DayPlan,
  MealSlot,
  PlanHistoryEntry,
  PlanPick,
  Recipe,
} from "./types";

/**
 * Conversational plan adjustment: the one place TinyTable uses a language model.
 *
 * Contract (strict):
 *   parent sentence -> model parses INTENT ONLY (structured JSON)
 *                   -> rules engine filters a safe candidate pool
 *                   -> deterministic selection inside that pool
 *                   -> model may narrate the result in its own words
 *
 * The model can never name a recipe, never bypass a redline, never introduce
 * an allergen outside the schedule. If parsing fails or no key is set, a
 * keyword fallback yields the same intent shape so the feature always works.
 */

export type AdjustIntent =
  | { kind: "swap_slot"; slot: MealSlot | null; reason: string }
  | { kind: "avoid_food"; slot: MealSlot | null; foodIds: string[]; reason: string }
  | { kind: "prefer_food"; slot: MealSlot | null; foodIds: string[]; reason: string }
  | { kind: "swap_all"; reason: string }
  | { kind: "reject_current"; slot: MealSlot; reason: string }
  | { kind: "question"; reason: string };

export interface AdjustResult {
  changes: Partial<Record<MealSlot, PlanPick>>;
  message: string;
  refused: boolean;
  refusalReason?: string;
}

export interface AdjustInput {
  text: string;
  profile: BabyProfile;
  plan: DayPlan;
  history: PlanHistoryEntry[];
  exposures: AllergenExposure[];
}

// ---------------- intent parsing ----------------

const SLOT_WORDS: Record<string, MealSlot> = {
  breakfast: "breakfast", morning: "breakfast", brekkie: "breakfast",
  lunch: "lunch", midday: "lunch", lunchtime: "lunch",
  dinner: "dinner", supper: "dinner", evening: "dinner", tonight: "dinner", night: "dinner",
  snack: "snack", afternoon: "snack", snacktime: "snack",
};

const NEGATE_RE = /(don'?t|do not|no more|not|never|avoid|stop|skip|instead of|rather than|tired of|sick of|bored of|had enough|didn'?t like|rejected|threw|spat|refused)/i;
const ACTION_RE = /(swap|change|replace|use|make|cook|give|serve|add|include|put|try|do|have got|got|left)/i;
const PREFER_RE = /(have|got|only|left|use|using|make|cook|with|something with|some|add|include|craving|wants|prefer|would like|feel like)/i;
const SWAP_ALL_RE = /(whole day|entire day|all (the )?meals|everything|start over|redo|different day|nothing (here|this)|hate (this|it all))/i;
const QUESTION_RE = /^(can|could|should|is|are|does|do|what|why|how|when|which)\b/i;

export function parseIntentFallback(text: string): AdjustIntent {
  const t = text.toLowerCase().trim();
  const slot = (Object.keys(SLOT_WORDS) as string[]).find((w) => new RegExp("\\b" + w + "\\b").test(t));
  const slotValue = slot ? SLOT_WORDS[slot] : null;

  if (SWAP_ALL_RE.test(t)) return { kind: "swap_all", reason: text };
  // A question that merely mentions "have" or "can" is still a question
  // unless it carries an explicit action verb.
  if (QUESTION_RE.test(t) && !NEGATE_RE.test(t) && !ACTION_RE.test(t)) {
    return { kind: "question", reason: text };
  }

  const foods = foodIndex();
  const mentioned: string[] = [];
  for (const f of foods.values()) {
    const key = f.name.toLowerCase().split(/[,(]/)[0].trim();
    if (new RegExp("\\b" + key + "\\b", "i").test(t)) mentioned.push(f.id);
  }
  if (NEGATE_RE.test(t)) return { kind: "avoid_food", slot: slotValue, foodIds: mentioned, reason: text };
  if (PREFER_RE.test(t) && mentioned.length > 0) return { kind: "prefer_food", slot: slotValue, foodIds: mentioned, reason: text };
  if (/(swap|change|replace|different|else|instead)/i.test(t)) return { kind: "swap_slot", slot: slotValue, reason: text };
  return { kind: "question", reason: text };
}

const INTENT_SYSTEM = [
  "You parse a parent's request about their baby's meal plan into strict JSON.",
  "Output ONLY a JSON object matching one of these shapes:",
  '{"kind":"swap_slot","slot":"breakfast|lunch|snack|dinner|null"}',
  '{"kind":"avoid_food","slot":"...|null","foods":["food name",...]}',
  '{"kind":"prefer_food","slot":"...|null","foods":["food name",...]}',
  '{"kind":"swap_all"}',
  '{"kind":"reject_current","slot":"..."}',
  '{"kind":"question"}',
  "Rules: slot is null when the parent did not name a meal. Extract plain food names (for example 'salmon', 'sweet potato') from their words; do not invent foods they did not mention. Use question only when they are asking something, not requesting a change. Never include anything else.",
].join("\n");

function envOr(name: string, env: Record<string, string | undefined>, fallback: string): string {
  const v = env[name] ?? process.env?.[name];
  return typeof v === "string" && v.length > 0 ? v : fallback;
}

export function intentConfigured(env: Record<string, string | undefined> = {}): boolean {
  const k = envOr("DEEPSEEK_API_KEY", env, "");
  return k.length > 0 && !k.startsWith("PLACEHOLDER");
}

/** Call DeepSeek to parse intent. Returns null on any failure (caller falls back). */
export async function parseIntentWithLLM(text: string, env: Record<string, string | undefined> = {}): Promise<AdjustIntent | null> {
  const apiKey = envOr("DEEPSEEK_API_KEY", env, "");
  if (!apiKey || apiKey.startsWith("PLACEHOLDER")) return null;
  const baseUrl = envOr("DEEPSEEK_BASE_URL", env, "https://api.deepseek.com").replace(/\/$/, "");
  const model = envOr("DEEPSEEK_MODEL", env, "deepseek-chat");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(baseUrl + "/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + apiKey },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: INTENT_SYSTEM },
          { role: "user", content: text.slice(0, 500) },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const raw = data.choices?.[0]?.message?.content;
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { kind?: string; slot?: string | null; foods?: string[] };
    if (typeof parsed.kind !== "string") return null;
    const foods = foodIndex();
    const resolveFood = (name: string): string | null => {
      const n = name.toLowerCase().trim();
      for (const f of foods.values()) {
        const key = f.name.toLowerCase().split(/[,(]/)[0].trim();
        if (key === n || n.includes(key) || key.includes(n)) return f.id;
      }
      return null;
    };
    const slot = parsed.slot && parsed.slot in SLOT_WORDS ? (parsed.slot as MealSlot) : null;
    const foodIds = Array.isArray(parsed.foods) ? parsed.foods.map(resolveFood).filter((x): x is string => !!x) : [];
    switch (parsed.kind) {
      case "swap_slot": return { kind: "swap_slot", slot, reason: text };
      case "avoid_food": return { kind: "avoid_food", slot, foodIds, reason: text };
      case "prefer_food": return { kind: "prefer_food", slot, foodIds, reason: text };
      case "swap_all": return { kind: "swap_all", reason: text };
      case "reject_current": return { kind: "reject_current", slot: slot ?? "lunch", reason: text };
      default: return { kind: "question", reason: text };
    }
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Let the model phrase the outcome. Falls back to the deterministic message. */
export async function narrateAdjust(deterministic: string, intent: AdjustIntent, env: Record<string, string | undefined> = {}): Promise<string> {
  const apiKey = envOr("DEEPSEEK_API_KEY", env, "");
  if (!apiKey || apiKey.startsWith("PLACEHOLDER")) return deterministic;
  const baseUrl = envOr("DEEPSEEK_BASE_URL", env, "https://api.deepseek.com").replace(/\/$/, "");
  const model = envOr("DEEPSEEK_MODEL", env, "deepseek-chat");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(baseUrl + "/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + apiKey },
      body: JSON.stringify({
        model,
        temperature: 0.5,
        messages: [
          {
            role: "system",
            content:
              "You rephrase a meal-plan outcome for a tired parent. Warm, direct, under 40 words, no emojis, no exclamation marks, no medical advice. Keep every fact in the provided outcome exactly. Output only the sentence.",
          },
          { role: "user", content: "Outcome: " + deterministic + "\nParent asked: " + intent.reason },
        ],
      }),
    });
    if (!res.ok) return deterministic;
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const s = data.choices?.[0]?.message?.content?.trim();
    if (!s || s.length > 240) return deterministic;
    return s;
  } catch {
    return deterministic;
  } finally {
    clearTimeout(timer);
  }
}

// ---------------- deterministic adjustment ----------------

function buildReason(recipe: Recipe, foodNames: string[]): string {
  const iron = recipe.nutritionPerServing.ironMg ?? 0;
  const bits: string[] = [];
  if (foodNames.length > 0) bits.push("uses " + foodNames.join(" and ") + " like you asked");
  if (iron >= 1.5) bits.push(iron.toFixed(1) + " mg iron");
  if (recipe.prepMin + recipe.cookMin <= 15) bits.push("ready in " + (recipe.prepMin + recipe.cookMin) + " min");
  if (bits.length === 0) bits.push("fits " + recipe.texture.replace(/_/g, " "));
  return bits.join(", ") + ".";
}

export function applyIntent(input: AdjustInput, intent: AdjustIntent): AdjustResult {
  const foods = foodIndex();
  const profile = input.profile;
  const b = new Date(profile.birthDate + "T00:00:00Z");
  const t = new Date(input.plan.date + "T00:00:00Z");
  let ageMonths = (t.getUTCFullYear() - b.getUTCFullYear()) * 12 + (t.getUTCMonth() - b.getUTCMonth());
  if (t.getUTCDate() < b.getUTCDate()) ageMonths -= 1;
  const safetyCtx = { ageMonths, profile: { allergenAvoid: profile.allergenAvoid }, exposures: input.exposures };
  const observing = input.exposures.some((e) => e.status === "observing");
  void stageForAge(ageMonths);
  const recent = new Set(input.history.filter((h) => h.action === "rejected").slice(0, 10).map((h) => h.recipeId));

  const slots: MealSlot[] = ["breakfast", "lunch", "snack", "dinner"];
  const changes: Partial<Record<MealSlot, PlanPick>> = {};
  const otherToday = new Set(slots.map((s) => input.plan.meals[s]?.recipeId).filter(Boolean) as string[]);

  // Day-level invariant: at most one brand-new allergen across the day.
  const plannedGroups = new Set<AllergenGroup>(
    slots.flatMap((s) => {
      const id = input.plan.meals[s]?.recipeId;
      const r = id ? RECIPES.find((x) => x.id === id) : null;
      return r ? introducedAllergens(r, foods, input.exposures, profile.allergenAvoid) : [];
    }),
  );
  let newAllergenBudget = plannedGroups.size > 0 ? 0 : 1;

  const allowsAllergen = (r: Recipe): boolean => {
    const intros = introducedAllergens(r, foods, input.exposures, profile.allergenAvoid);
    if (intros.length === 0) return true;
    if (intros.every((g) => plannedGroups.has(g))) return true;
    return newAllergenBudget > 0;
  };

  const safe = (r: Recipe): boolean => {
    if (ageMonths < r.minAgeMonths || ageMonths > r.maxAgeMonths) return false;
    if (!r.approach.includes(profile.feedingApproach)) return false;
    if (checkRecipe(r, foods, safetyCtx).blocked) return false;
    if (recent.has(r.id)) return false;
    if (observing && introducedAllergens(r, foods, input.exposures, profile.allergenAvoid).length > 0) return false;
    return true;
  };

  const pick = (recipe: Recipe, extra: string): PlanPick => ({
    recipeId: recipe.id,
    reason: buildReason(recipe, extra ? [extra] : []),
    safetyNotes: checkRecipe(recipe, foods, safetyCtx).warnings,
    introducesAllergen: introducedAllergens(recipe, foods, input.exposures, profile.allergenAvoid)[0] ?? null,
  });

  const commit = (slot: MealSlot, r: Recipe) => {
    const intros = introducedAllergens(r, foods, input.exposures, profile.allergenAvoid);
    if (intros.length > 0 && !intros.every((g) => plannedGroups.has(g))) newAllergenBudget--;
    changes[slot] = pick(r, "");
    otherToday.add(r.id);
  };

  const poolFor = (slot: MealSlot, pred: (r: Recipe) => boolean = () => true): Recipe[] =>
    RECIPES.filter(
      (r) =>
        r.mealSlots.includes(slot) &&
        safe(r) &&
        allowsAllergen(r) &&
        r.id !== input.plan.meals[slot]?.recipeId &&
        !otherToday.has(r.id) &&
        pred(r),
    );

  const byIron = (a: Recipe, b: Recipe) =>
    (b.nutritionPerServing.ironMg ?? 0) + (b.tags.includes("iron-rich") ? 2 : 0) -
    ((a.nutritionPerServing.ironMg ?? 0) + (a.tags.includes("iron-rich") ? 2 : 0));

  const refuse = (msg: string, why: string): AdjustResult => ({ changes: {}, message: msg, refused: true, refusalReason: why });

  switch (intent.kind) {
    case "swap_slot": {
      const targets = intent.slot ? [intent.slot] : slots;
      for (const slot of targets) {
        const pool = poolFor(slot).sort(byIron);
        if (pool.length === 0) return refuse("I couldn't find a safe alternative for " + slot + " under your current rules.", "no safe candidate");
        commit(slot, pool[Math.floor(Math.random() * Math.min(3, pool.length))]);
      }
      const n = Object.keys(changes).length;
      return { changes, message: n === 1 ? "Swapped " + Object.keys(changes)[0] + "." : "Reworked " + n + " meals.", refused: false };
    }
    case "prefer_food": {
      const targets = intent.slot ? [intent.slot] : slots;
      const names = intent.foodIds.map((id) => foods.get(id)?.name).filter(Boolean) as string[];
      let matched = 0;
      for (const slot of targets) {
        const pool = poolFor(slot, (r) => r.ingredients.some((i) => intent.foodIds.includes(i.foodId))).sort(
          (a, b) =>
            b.ingredients.filter((i) => intent.foodIds.includes(i.foodId)).length -
            a.ingredients.filter((i) => intent.foodIds.includes(i.foodId)).length,
        );
        if (pool.length === 0) continue;
        commit(slot, pool[0]);
        const used = pool[0].ingredients.filter((i) => intent.foodIds.includes(i.foodId)).map((i) => foods.get(i.foodId)?.name.toLowerCase());
        changes[slot] = { ...changes[slot]!, reason: buildReason(pool[0], used.filter(Boolean) as string[]) };
        matched++;
      }
      if (matched === 0) {
        return refuse(
          "Nothing with " + names.join(", ") + " fits " + profile.name + " right now. It may be outside the age range, on your avoid list, or a new allergen while another is being watched.",
          "no safe recipe with those foods",
        );
      }
      return { changes, message: matched === 1 ? "Updated " + Object.keys(changes)[0] + " with what you have." : "Updated " + matched + " meals with what you have.", refused: false };
    }
    case "avoid_food": {
      const names = intent.foodIds.map((id) => foods.get(id)?.name).filter(Boolean) as string[];
      const targets = intent.slot
        ? [intent.slot]
        : slots.filter((s) => {
            const id = input.plan.meals[s]?.recipeId;
            const r = id ? RECIPES.find((x) => x.id === id) : null;
            return r ? r.ingredients.some((i) => intent.foodIds.includes(i.foodId)) : false;
          });
      if (targets.length === 0) return { changes: {}, message: "None of today's meals contain " + names.join(", ") + ", so nothing to change.", refused: false };
      for (const slot of targets) {
        const pool = poolFor(slot, (r) => !r.ingredients.some((i) => intent.foodIds.includes(i.foodId)));
        if (pool.length === 0) return refuse("I couldn't replace " + slot + " without " + names.join(", ") + " under your rules.", "no safe alternative");
        commit(slot, pool[0]);
      }
      return { changes, message: "Took " + names.join(", ") + " out of " + targets.join(" and ") + ".", refused: false };
    }
    case "reject_current": {
      const slot = intent.slot;
      const pool = poolFor(slot).sort(byIron);
      if (pool.length === 0) return refuse("Nothing else fits " + slot + " right now.", "no safe candidate");
      commit(slot, pool[0]);
      return { changes, message: "Noted, and swapped " + slot + ".", refused: false };
    }
    case "swap_all": {
      for (const slot of slots) {
        const pool = poolFor(slot).sort(byIron);
        if (pool.length === 0) continue;
        commit(slot, pool[Math.floor(Math.random() * Math.min(3, pool.length))]);
      }
      const n = Object.keys(changes).length;
      if (n === 0) return refuse("I couldn't rework anything under the current rules.", "no safe candidate");
      return { changes, message: "Reworked " + n + " meal" + (n === 1 ? "" : "s") + " for the day.", refused: false };
    }
    case "question":
    default:
      return { changes: {}, message: "I can swap a meal, cook around what you have, or take a food out. Tell me which meal and what to change.", refused: false };
  }
}
