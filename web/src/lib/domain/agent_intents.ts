import { RECIPES } from "@/data/recipes";
import { foodIndex } from "@/data/foods";
import { applyIntent, type AdjustIntent } from "./adjust";
import { OBSERVATION_DAYS } from "./agent";
import { awaitingVerdict, nextToIntroduce } from "./allergens";
import {
  CAFFEINE_MAX_AGE,
  HONEY_MIN_AGE,
  JUICE_MIN_AGE,
  SALT_MIN_AGE,
  SUGAR_MIN_AGE,
  checkRecipe,
} from "./safety";
import { ageInMonths } from "./stages";
import {
  ALLERGEN_GROUPS,
  ALLERGEN_LABELS,
  MEAL_SLOT_LABELS,
  SLOT_ORDER,
  SLOT_WINDOWS,
  type AllergenExposure,
  type AllergenGroup,
  type BabyProfile,
  type DayPlan,
  type Food,
  type LogAmount,
  type LogSlot,
  type MealLog,
  type MealSlot,
  type PlanHistoryEntry,
  type PlanPick,
  type Recipe,
} from "./types";

/**
 * Pip's brain — the conversational agent behind the centre button.
 *
 * Contract (same as adjust.ts, generalised to every intent in brief §5.1):
 *   parent sentence -> model parses INTENT ONLY (strict JSON)
 *                   -> this module resolves every action deterministically
 *                     inside the safety engine
 *                   -> the model may narrate the outcome
 *
 * The model never picks a recipe, never bypasses a redline and never writes a
 * verdict: every safety sentence below is produced by rules (or copied
 * verbatim from safety.ts) so the fallback parser and the LLM parser reach
 * exactly the same decisions for the same words.
 */

/** Source badges the UI may render next to an answer (see components/source-badge.tsx). */
export type SourceKey = "AAP" | "NHS" | "FDA" | "WHO" | "LEAP" | "USDA";

export type AgentIntent =
  | { kind: "swap_slot"; slot: MealSlot | null }
  | { kind: "reject_current"; slot: MealSlot }
  | { kind: "prefer_food"; slot: MealSlot | null; foodIds: string[] }
  | { kind: "avoid_food"; slot: MealSlot | null; foodIds: string[] }
  | { kind: "swap_all" }
  | { kind: "log_meal"; slot: LogSlot | null; amount: LogAmount; foodIds: string[]; note?: string }
  | { kind: "reaction"; group: AllergenGroup | null; note?: string }
  | { kind: "clear_allergen"; group: AllergenGroup | null }
  | { kind: "pantry_add"; foodIds: string[] }
  | { kind: "pantry_remove"; foodIds: string[] }
  | { kind: "like"; foodIds: string[] }
  | { kind: "dislike"; foodIds: string[] }
  | { kind: "can_eat"; foodIds: string[] }
  | { kind: "plan_question"; topic: "whats_for" | "why" | "next_allergen" | null; slot?: MealSlot | null }
  | { kind: "help" }
  | { kind: "question" };

export interface FoodFact {
  foodId: string;
  verdict: "yes" | "not_yet" | "avoid" | "never";
  fromAgeMonths?: number;
  /** Engine wording (verbatim when it comes from a redline) or the prep rule. */
  note: string;
}

export type AgentAction =
  | { type: "swap"; slot: MealSlot | "all" }
  | { type: "reject"; slot: MealSlot }
  | { type: "prefer" | "avoid"; slots: MealSlot[]; foodIds: string[] }
  | { type: "log"; slot: LogSlot; amount: LogAmount; recipeId: string | null; foodIds: string[]; note?: string }
  | { type: "reaction"; group: AllergenGroup; note?: string }
  | { type: "clear_allergen"; group: AllergenGroup }
  | { type: "pantry_add" | "pantry_remove"; foodIds: string[] }
  | { type: "like" | "dislike"; foodIds: string[] }
  | {
      type: "answer";
      topic: "can_eat" | "whats_for" | "why" | "next_allergen" | "help" | "clarify";
      foodIds?: string[];
      sources?: SourceKey[];
      facts?: FoodFact[];
    }
  | { type: "regenerate" };

export interface AgentTurnInput {
  text: string;
  profile: BabyProfile;
  plan: DayPlan | null;
  history: PlanHistoryEntry[];
  exposures: AllergenExposure[];
  logs: MealLog[];
  pantryFoodIds: string[];
  now?: Date;
}

export interface AgentReply {
  message: string;
  intent: AgentIntent["kind"];
  parsedBy: "llm" | "fallback";
  actions: AgentAction[];
  changes?: Partial<Record<MealSlot, PlanPick>>;
  needsConfirmation?: AgentAction;
  suggestions: string[];
  refused?: boolean;
}

// ---------------- shared vocabulary ----------------

const SLOT_WORDS: Record<string, MealSlot> = {
  breakfast: "breakfast", morning: "breakfast", brekkie: "breakfast",
  lunch: "lunch", midday: "lunch", lunchtime: "lunch",
  dinner: "dinner", supper: "dinner", evening: "dinner", tonight: "dinner", night: "dinner",
  snack: "snack", afternoon: "snack", snacktime: "snack",
};

const MEAL_SLOTS: MealSlot[] = ["breakfast", "lunch", "snack", "dinner"];

/** Allergen words -> the food that best stands in for the group when no recipe food was named. */
const GROUP_REPRESENTATIVE: Record<AllergenGroup, string> = {
  milk: "milk-cows",
  egg: "egg",
  peanut: "peanut-butter",
  tree_nut: "almond-butter",
  wheat: "bread-whole-wheat",
  soy: "tofu",
  sesame: "tahini",
  fish: "salmon",
  shellfish: "shrimp",
};

const GROUP_WORDS: Record<AllergenGroup, RegExp> = {
  milk: /\b(milk|dairy|yogou?rt|cheese|casein|lactose|(?<!\b(?:peanut|almond|cashew|nut|seed|sunflower) )butter)\b/i,
  egg: /\b(eggs?|mayonnaise|mayo)\b/i,
  peanut: /\b(peanuts?|pb|peanut butter)\b/i,
  tree_nut: /\b(nuts?|almonds?|walnuts?|cashews?|pecans?|hazelnuts?|pistachios?|nut butter)\b/i,
  wheat: /\b(wheat|gluten|bread|pasta|couscous|flour|cereal)\b/i,
  soy: /\b(soy|soya|tofu|edamame|soy sauce|miso)\b/i,
  sesame: /\b(sesame|tahini|hummus)\b/i,
  fish: /\b(fish|salmon|cod|tuna|trout|sardines?|plaice)\b/i,
  shellfish: /\b(shrimp|prawns?|shellfish|lobster|crab|crayfish)\b/i,
};

export const EXAMPLE_COMMANDS = [
  "Swap lunch",
  "We have zucchini and chicken",
  "Log lunch: loved it",
  "Can she have strawberries?",
] as const;

const NO_PLAN_MESSAGE =
  "No plan yet — tap 'Set the table' on Today and I'll set four meals in seconds.";

function escapeRe(s: string): string {
  return s.replace(/[.*+?^{}()|[\]\\]/g, "\\$&");
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** Local calendar date (logs carry local dates). */
export function localIsoDate(d: Date): string {
  return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
}

export function findSlot(text: string): MealSlot | null {
  for (const w of Object.keys(SLOT_WORDS)) {
    if (new RegExp("\\b" + w + "\\b", "i").test(text)) return SLOT_WORDS[w];
  }
  return null;
}

/** The slot whose clock window contains `now` (null between windows). */
export function currentSlot(now: Date): MealSlot | null {
  const hm = pad2(now.getHours()) + ":" + pad2(now.getMinutes());
  for (const s of SLOT_ORDER) {
    const w = SLOT_WINDOWS[s];
    if (hm >= w.start && hm < w.end) return s;
  }
  return null;
}

/** HH:MM of a SLOT_WINDOWS boundary as minutes since midnight. */
function windowMinutes(hm: string): number {
  const [h, m] = hm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

function nowMinutes(now: Date): number {
  return now.getHours() * 60 + now.getMinutes();
}

/** Short display name: "Peanut butter (smooth, unsalted)" -> "Peanut butter". */
export function foodDisplayName(f: Food): string {
  const base = f.name.split(/[,(]/)[0].trim();
  return base.charAt(0).toUpperCase() + base.slice(1);
}

function recipeName(id: string | null | undefined): string | null {
  const r = id ? RECIPES.find((x) => x.id === id) : null;
  return r ? r.name : null;
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function lowerFirst(s: string): string {
  return s.charAt(0).toLowerCase() + s.slice(1);
}

function foodVariants(f: Food): string[] {
  const base = f.name.toLowerCase().split(/[,(]/)[0].trim();
  const out = new Set<string>([base]);
  if (/ies$/.test(base)) out.add(base.replace(/ies$/, "y"));
  if (/s$/.test(base)) out.add(base.replace(/s$/, ""));
  // Parents say the short word ("rice" for "white rice") — match id tokens too.
  const GENERIC = new Set(["baby", "whole", "fresh", "dried", "infant", "cooked", "smooth", "unsalted", "pasteurised", "pasteurized"]);
  for (const w of f.id.split("-")) {
    if (w.length >= 4 && !GENERIC.has(w)) out.add(w);
  }
  return [...out].filter((k) => k.length >= 2);
}

/** Same resolver as adjust.ts (LLM names -> ids), plus allergen stand-ins. */
function resolveFood(name: string, foods: Map<string, Food>): string | null {
  const n = name.toLowerCase().trim();
  if (!n) return null;
  for (const f of foods.values()) {
    const key = f.name.toLowerCase().split(/[,(]/)[0].trim();
    if (key === n || n.includes(key) || (n.length >= 3 && key.includes(n))) return f.id;
  }
  for (const g of ALLERGEN_GROUPS) if (GROUP_WORDS[g].test(n)) return GROUP_REPRESENTATIVE[g];
  return null;
}

/**
 * Scan a sentence for foods and allergen-group words. Group words are widened
 * to every food in that group so "no dairy" really covers cheese and yogurt.
 */
export function scanFoods(text: string, foods: Map<string, Food>): { foodIds: string[]; groups: AllergenGroup[]; named: string[] } {
  const named: string[] = [];
  for (const f of foods.values()) {
    if (foodVariants(f).some((k) => new RegExp("\\b" + escapeRe(k) + "\\b", "i").test(text))) named.push(f.id);
  }
  const groups = ALLERGEN_GROUPS.filter((g) => GROUP_WORDS[g].test(text));
  const foodIds = [...named];
  for (const g of groups) {
    for (const f of foods.values()) if (f.allergenGroup === g && !foodIds.includes(f.id)) foodIds.push(f.id);
  }
  return { foodIds, groups, named };
}

// ---------------- keyword fallback parser ----------------

const HELP_RE = /^\s*(help|what can you do|what do you do|what else can you do|what can i (say|ask|do))\b/i;
const SWAP_ALL_RE =
  /\b(whole day|entire day|all (the )?meals|everything|start (the day |today |over)over|redo|different day|nothing (here|this)|set the table|make (me )?(a |today'?s )?plan|plan (the |my |today'?s )day|regenerate|fresh (plan|start)|new plan)\b/i;
const FINE_RE =
  /\b(went (fine|well|ok|okay|great|smoothly)|all good|no reaction|didn'?t react|did not react|tolerated|cleared|did fine|was fine|went down well|no issues?|all clear)\b/i;
const REACTION_RE =
  /\b(rash|hives|reaction|reacted|vomit(ed|ing)?|threw? up|sick(ened)?|swell(ing|ed)?|wheez(e|ing)|diarrhoea|diarrhea|broke out|red spots|flushed|eczema|flare(d)? up|trouble breathing|spots)\b/i;
const NOT_REACTION_RE = /\b(sick of|sick and tired|sick to death)\b/i;
const LOVE_LOG_RE =
  /\b(loved|liked|enjoyed|great|devoured|polished (it )?off|ate (it all|everything|the lot|it up)|finished (it|the lot|everything)|gobbled|wolfed|clean plate)\b/i;
const SOME_RE =
  /\b(half|some|a few (bites|mouthfuls)|a little|a bit|picked at|two bites|couple of bites|most of it|a couple of bites)\b/i;
const NONE_RE =
  /\b(refused|hated|spat|spit|didn'?t (eat|touch|want|like|finish)|did not (eat|touch|want|like)|not today|threw (it|the|his|her|their)|wouldn'?t (eat|touch|have)|no way|not having it|turned (his|her|their) (nose|head)|none of it)\b/i;
const EVENT_PAST_RE =
  /\b(refused|hated|spat|spit|didn'?t eat|loved|liked|enjoyed|had|ate|tried|gobbled|devoured|polished|finished|threw)\b/i;
const OUT_RE = /\b(out of|ran out|run out|all out|we'?re out|finished the|used (it all|up)|none left)\b/i;
const PANTRY_WORD_RE = /\bpantry\b/i;
const PANTRY_ADD_RE =
  /\b(pantry|bought|picked up|in the house|at home|in the (fridge|freezer|cupboard|kitchen)|we'?ve got|we got|we have|got some|stocked)\b/i;
const PANTRY_REMOVE_RE = /\b(no more|remove|take .* out|delete|not in|drop)\b/i;
const LIKE_RE = /\b(love[sd]?|like[sd]?|loving|favo[u]?rite|obsessed (with|by)|can'?t get enough|big fan|enjoys)\b/i;
const DISLIKE_RE =
  /\b(hate[sd]?|dislike[sd]?|doesn'?t like|does not like|don'?t like|not a fan|refuses?|never (again|wants)|isn'?t (a )?fan)\b/i;
const CAN_EAT_RE =
  /\b(can|could|may|might) (?:i |we |you )?(?:she|he|baby|him|her|it|they|we|i|you)\s+(?:have|eat|try|drink)\b|\b(?:can|could) (?:i|we) (?:give|feed)\b|\bis [^?.!]*?\b(?:ok(?:ay)?|safe|fine|allowed|alright|good to eat|fine to eat)\b|\bwhen can\b|\bwhen (?:she|he) (?:can|could)\b|\ballow(?:ed|ed)?\b|\bsafe (?:for|to)\b/i;
const NEXT_RE =
  /\b(next|another|which) (allergen|new (?:food|taste)|one to (?:try|introduce)|introduc)|\bwhen (?:do|should|can|will) (?:we|i) (?:try|introduce)\b|\bnext up\b|\ballergen (?:schedule|calendar)\b/i;
const WHY_RE = /\bwhy\b|\breason\b|\bbecause\b/i;
const WHATS_FOR_RE =
  /\bwhat(?:'?s| is| are| do we| does| have we|'ve we| will| should)\b|\bmenu\b|\bon (?:the )?table\b|\b(?:what|anything) (?:for|to eat)\b/i;
const REJECT_RE = /^\s*(not this|not that|nope|nah|no not this|don'?t (?:want|like) (?:this|that)( one)?|don'?t serve this)\b/i;
const AVOID_RE =
  /\b(no|not|without|skip|avoid|take .* out|remove|none of|nothing with|free of|off the menu|don'?t (?:want|use|give|serve)|do not (?:want|use|give|serve)|-free|no more)\b/i;
const PREFER_RE =
  /\b(have|got|only|left|use|using|make|cook|with|something with|add|include|craving|wants|prefer|would like|feel like|plenty of|lots of|got some)\b/i;
const SWAP_RE =
  /\b(swap|change|replace|different|else|instead|rather|other option|something (?:else|other|new))\b/i;
const EXTRA_RE = /\bextra\b/i;
const PURE_QUESTION_RE = /^(do|does|did|is|are|was|were|has|have|will|would|should)\b/i;

export function parseAgentIntentFallback(text: string): AgentIntent {
  const t = text.toLowerCase().trim();
  const foods = foodIndex();
  const slot = findSlot(t);
  const { foodIds, groups, named } = scanFoods(t, foods);
  const group = groups[0] ?? null;
  const repFood = (): string[] => (named.length ? named : groups.map((g) => GROUP_REPRESENTATIVE[g]));

  if (HELP_RE.test(t)) return { kind: "help" };
  if (CAN_EAT_RE.test(t) && (named.length || groups.length)) return { kind: "can_eat", foodIds: repFood() };
  if (SWAP_ALL_RE.test(t)) return { kind: "swap_all" };
  // "went fine / all good / no reaction" is the clear verdict — check before the reaction words.
  if (FINE_RE.test(t)) return { kind: "clear_allergen", group };
  if (REACTION_RE.test(t) && !NOT_REACTION_RE.test(t)) return { kind: "reaction", group, note: text };

  // Pantry bookkeeping (explicit pantry words, or shopping language without a meal in mind).
  const cookIt =
    !!slot || /\b(use|using|cook|make|with|for (?:breakfast|lunch|dinner|snack)|something with)\b/i.test(t);
  if (named.length && (OUT_RE.test(t) || (PANTRY_WORD_RE.test(t) && PANTRY_REMOVE_RE.test(t)))) {
    return { kind: "pantry_remove", foodIds: named };
  }
  if (named.length && !cookIt && (PANTRY_WORD_RE.test(t) || PANTRY_ADD_RE.test(t))) {
    return { kind: "pantry_add", foodIds: named };
  }

  // A meal that happened: past-tense verdict words -> a log for that slot (current slot inferred later).
  const amount: LogAmount | null = NONE_RE.test(t) ? "none" : SOME_RE.test(t) ? "some" : LOVE_LOG_RE.test(t) ? "loved" : null;
  if (amount && (slot || named.length === 0 || EVENT_PAST_RE.test(t))) {
    return { kind: "log_meal", slot: slot ?? (EXTRA_RE.test(t) ? "extra" : null), amount, foodIds: named, note: text };
  }

  // Pure yes/no questions about preferences are questions, not commands.
  if (PURE_QUESTION_RE.test(t) && /\?\s*$/.test(t) && !/(swap|log|add|remove|take|put)\b/i.test(t)) {
    return { kind: "question" };
  }

  if (named.length && DISLIKE_RE.test(t)) return { kind: "dislike", foodIds: named };
  if (named.length && LIKE_RE.test(t)) return { kind: "like", foodIds: named };

  if (NEXT_RE.test(t)) return { kind: "plan_question", topic: "next_allergen" };
  if (WHY_RE.test(t)) return { kind: "plan_question", topic: "why", slot };
  if (WHATS_FOR_RE.test(t)) return { kind: "plan_question", topic: "whats_for", slot };

  if (REJECT_RE.test(t) && slot) return { kind: "reject_current", slot };

  if (foodIds.length && AVOID_RE.test(t)) return { kind: "avoid_food", slot, foodIds };
  if (foodIds.length && (PREFER_RE.test(t) || cookIt)) return { kind: "prefer_food", slot, foodIds };
  if (SWAP_RE.test(t)) return { kind: "swap_slot", slot };
  return { kind: "question" };
}

// ---------------- LLM intent parsing (intent only, strict JSON) ----------------

const INTENT_SYSTEM = [
  "You parse a parent's request to Pip, a baby meal-plan helper, into strict JSON. Output ONLY a JSON object.",
  "Shapes (slot is null when no meal is named):",
  '{"kind":"swap_slot","slot":"breakfast|lunch|snack|dinner|null"}',
  '{"kind":"reject_current","slot":"breakfast|lunch|snack|dinner"}',
  '{"kind":"prefer_food","slot":"breakfast|lunch|snack|dinner|null","foods":["food name"]}',
  '{"kind":"avoid_food","slot":"breakfast|lunch|snack|dinner|null","foods":["food name"]}',
  '{"kind":"swap_all"}',
  '{"kind":"log_meal","slot":"breakfast|lunch|snack|dinner|extra|null","amount":"loved|some|none","foods":["food name"],"note":"optional short quote"}',
  '{"kind":"reaction","group":"milk|egg|peanut|tree_nut|wheat|soy|sesame|fish|shellfish|null","note":"optional"}',
  '{"kind":"clear_allergen","group":"milk|egg|peanut|tree_nut|wheat|soy|sesame|fish|shellfish|null"}',
  '{"kind":"pantry_add","foods":["food name"]}',
  '{"kind":"pantry_remove","foods":["food name"]}',
  '{"kind":"like","foods":["food name"]}',
  '{"kind":"dislike","foods":["food name"]}',
  '{"kind":"can_eat","foods":["food name"]}',
  '{"kind":"plan_question","topic":"whats_for|why|next_allergen|null"}',
  '{"kind":"help"}',
  '{"kind":"question"}',
  "Rules: a past-tense report of how a meal went (loved it, only ate half, refused) is log_meal; a general preference (loves carrots, hates banana) is like/dislike; a rash, hives or vomiting is reaction; 'went fine', 'no reaction', 'all good' about a food is clear_allergen. 'can she have X', 'is X ok' is can_eat. 'what's for lunch' is whats_for, 'why this' is why, 'next allergen' is next_allergen. Extract plain food names from the parent's words; never invent foods. Use question only when nothing else fits. Never include anything else.",
].join("\n");

function envOr(name: string, env: Record<string, string | undefined>, fallback: string): string {
  const v = env[name] ?? process.env?.[name];
  return typeof v === "string" && v.length > 0 ? v : fallback;
}

export function agentConfigured(env: Record<string, string | undefined> = {}): boolean {
  const k = envOr("DEEPSEEK_API_KEY", env, "");
  return k.length > 0 && !k.startsWith("PLACEHOLDER");
}

interface ChatOptions {
  temperature: number;
  timeoutMs: number;
  json?: boolean;
  maxChars?: number;
}

/** One DeepSeek chat completion. Returns null on any failure (callers fall back). */
async function deepSeekChat(
  system: string,
  user: string,
  opts: ChatOptions,
  env: Record<string, string | undefined>,
): Promise<string | null> {
  const apiKey = envOr("DEEPSEEK_API_KEY", env, "");
  if (!apiKey || apiKey.startsWith("PLACEHOLDER")) return null;
  const baseUrl = envOr("DEEPSEEK_BASE_URL", env, "https://api.deepseek.com").replace(/\/$/, "");
  const model = envOr("DEEPSEEK_MODEL", env, "deepseek-chat");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs);
  try {
    const res = await fetch(baseUrl + "/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + apiKey },
      body: JSON.stringify({
        model,
        temperature: opts.temperature,
        ...(opts.json ? { response_format: { type: "json_object" } } : {}),
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const s = data.choices?.[0]?.message?.content?.trim();
    if (!s) return null;
    if (opts.maxChars && s.length > opts.maxChars) return null;
    return s;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const AMOUNTS: LogAmount[] = ["loved", "some", "none"];

/** Parse with DeepSeek. Same shapes as the fallback parser; null on any failure. */
export async function parseAgentIntentWithLLM(
  text: string,
  env: Record<string, string | undefined> = {},
): Promise<AgentIntent | null> {
  const raw = await deepSeekChat(INTENT_SYSTEM, text.slice(0, 500), { temperature: 0, timeoutMs: 7000, json: true }, env);
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as {
      kind?: string;
      slot?: string | null;
      foods?: string[];
      amount?: string;
      group?: string | null;
      note?: string;
      topic?: string | null;
    };
    if (typeof p.kind !== "string") return null;
    const foods = foodIndex();
    const ids = (arr: unknown): string[] =>
      Array.isArray(arr) ? arr.filter((x): x is string => typeof x === "string").map((n) => resolveFood(n, foods)).filter((x): x is string => !!x) : [];
    const slot = p.slot && p.slot in SLOT_WORDS ? (p.slot as MealSlot) : null;
    const group = ALLERGEN_GROUPS.find((g) => g === p.group) ?? null;
    const foodIds = ids(p.foods);
    switch (p.kind) {
      case "swap_slot": return { kind: "swap_slot", slot };
      case "reject_current": return { kind: "reject_current", slot: slot ?? "lunch" };
      case "prefer_food": return { kind: "prefer_food", slot, foodIds };
      case "avoid_food": return { kind: "avoid_food", slot, foodIds };
      case "swap_all": return { kind: "swap_all" };
      case "log_meal": {
        const amount = AMOUNTS.find((a) => a === p.amount) ?? "some";
        const logSlot: LogSlot | null = p.slot === "extra" ? "extra" : slot;
        return { kind: "log_meal", slot: logSlot, amount, foodIds, note: typeof p.note === "string" ? p.note.slice(0, 200) : undefined };
      }
      case "reaction": return { kind: "reaction", group, note: typeof p.note === "string" ? p.note.slice(0, 200) : undefined };
      case "clear_allergen": return { kind: "clear_allergen", group };
      case "pantry_add": return { kind: "pantry_add", foodIds };
      case "pantry_remove": return { kind: "pantry_remove", foodIds };
      case "like": return { kind: "like", foodIds };
      case "dislike": return { kind: "dislike", foodIds };
      case "can_eat": return { kind: "can_eat", foodIds };
      case "plan_question":
        return { kind: "plan_question", topic: p.topic === "whats_for" || p.topic === "why" || p.topic === "next_allergen" ? p.topic : null };
      case "help": return { kind: "help" };
      default: return { kind: "question" };
    }
  } catch {
    return null;
  }
}

// ---------------- deterministic turn resolution ----------------

function ageMonthsFor(profile: BabyProfile, now: Date): number {
  return ageInMonths(profile.birthDate, now);
}

function pickFor(plan: DayPlan | null, slot: MealSlot | null): PlanPick | null {
  if (!plan || !slot) return null;
  return plan.meals[slot] ?? null;
}

/** First ingredient of a recipe (or the first mentioned food) — the food a meal is "about". */
function keyFoodName(recipeId: string | null, foodIds: string[], foods: Map<string, Food>): string | null {
  const r = recipeId ? RECIPES.find((x) => x.id === recipeId) : null;
  const id = r?.ingredients[0]?.foodId ?? foodIds[0];
  const f = id ? foods.get(id) : undefined;
  return f ? lowerFirst(foodDisplayName(f)) : null;
}

function logMessage(amount: LogAmount, food: string | null, prior: MealLog[], recipeId: string | null, foodIds: string[]): string {
  const subject = food ?? "That meal";
  const sameDish = prior.filter((l) => recipeId && l.recipeId === recipeId);
  const loved = sameDish.filter((l) => l.amount === "loved").length + 1;
  const refused = sameDish.filter((l) => l.amount === "none").length + 1;
  switch (amount) {
    case "loved":
      if (sameDish.length === 0) return "Logged: loved it. First win for " + subject + " — I'll keep it coming.";
      return "Logged: loved it. " + cap(subject) + " is " + loved + " for " + (sameDish.length + 1) + " now — I'll keep it coming.";
    case "some":
      return "Logged: tried some. That still counts — every taste builds liking, so I'll keep " + subject + " in rotation.";
    default:
      if (recipeId && foodIds.length === 0) void 0;
      return refused >= 2
        ? "Logged: not today. " + cap(subject) + " gets a rest for a bit — I'll try it in a new combo next week."
        : "Logged: not today. No stress — " + subject + " can come back in a new combo soon.";
  }
}

/** Probe the safety engine for a single food on its own (redlines, age floor, avoid list). */
function probeFood(food: Food, foods: Map<string, Food>, profile: BabyProfile, exposures: AllergenExposure[], ageMonths: number) {
  const probe: Recipe = {
    id: "__probe__",
    name: food.name,
    minAgeMonths: 0,
    maxAgeMonths: 1000,
    stage: 1,
    texture: "finger_food",
    mealSlots: [],
    approach: [],
    prepMin: 0,
    cookMin: 0,
    steps: [],
    ingredients: [{ foodId: food.id, amountUs: "", amountMetric: "" }],
    nutritionPerServing: {},
    tags: [],
  };
  return checkRecipe(probe, foods, { ageMonths, profile: { allergenAvoid: profile.allergenAvoid }, exposures });
}

export interface FoodAnswer {
  fact: FoodFact;
  sources: SourceKey[];
  sentence: string;
}

/**
 * "Can she have X?" for one food — deterministic, sourced, engine wording verbatim.
 * Order: hard redlines (never / not yet) -> avoid list -> age floor -> allergen state.
 */
export function answerFood(
  food: Food,
  profile: BabyProfile,
  exposures: AllergenExposure[],
  ageMonths: number,
): FoodAnswer {
  const foods = foodIndex();
  const name = foodDisplayName(food);
  const v = probeFood(food, foods, profile, exposures, ageMonths);
  const has = (code: string) => v.codes.includes(code);
  const choking =
    food.chokingHazard === "needs_processing" || food.chokingHazard === "age_shape_rule"
      ? food.shapeRule ?? name + " needs a specific safe cut for young eaters."
      : null;

  const fact = (verdict: FoodFact["verdict"], fromAgeMonths: number | undefined, note: string): FoodFact => ({
    foodId: food.id,
    verdict,
    ...(fromAgeMonths !== undefined ? { fromAgeMonths } : {}),
    note,
  });

  if (has("caffeine")) {
    const m = v.messages[v.codes.indexOf("caffeine")] ?? "Caffeine (tea, coffee, chocolate) isn't for under-2s.";
    return { fact: fact("never", undefined, m), sources: ["AAP", "FDA"], sentence: name + ": " + m };
  }
  if (has("always_forbidden")) {
    const m = v.messages[v.codes.indexOf("always_forbidden")] ?? "Not safe for babies (raw, unpasteurized or alcohol).";
    return { fact: fact("never", undefined, m), sources: ["FDA"], sentence: name + ": " + m };
  }
  const redlines: Record<string, { age: number; short: string; sources: SourceKey[] }> = {
    honey_under_12m: { age: HONEY_MIN_AGE, short: "infant botulism risk", sources: ["FDA", "AAP"] },
    juice_under_12m: { age: JUICE_MIN_AGE, short: "mashed fruit or water instead", sources: ["AAP"] },
    added_salt_under_12m: { age: SALT_MIN_AGE, short: "baby kidneys can't handle it yet", sources: ["AAP", "NHS"] },
    added_sugar_under_24m: { age: SUGAR_MIN_AGE, short: "AAP guidance", sources: ["AAP"] },
  };
  for (const code of Object.keys(redlines)) {
    if (!has(code)) continue;
    const r = redlines[code];
    const m = v.messages[v.codes.indexOf(code)] ?? "";
    return {
      fact: fact("not_yet", r.age, m),
      sources: r.sources,
      sentence: name + ": not before " + r.age + " months (" + r.short + ").",
    };
  }
  if (has("allergen_match")) {
    const g = food.allergenGroup ? lowerFirst(ALLERGEN_LABELS[food.allergenGroup]) : "";
    const m = v.messages[v.codes.indexOf("allergen_match")] ?? name + " is on your avoid list.";
    return { fact: fact("avoid", undefined, m), sources: [], sentence: name + ": on your avoid list" + (g ? " (" + g + ")" : "") + "." };
  }
  if (has("food_under_min_age")) {
    const m = v.messages[v.codes.indexOf("food_under_min_age")] ?? name + " starts at " + food.minAgeMonths + " months.";
    return {
      fact: fact("not_yet", food.minAgeMonths, m),
      sources: ["AAP"],
      sentence: name + ": not before " + food.minAgeMonths + " months — your baby is " + ageMonths + " months.",
    };
  }

  // Fine by the redlines at this age: explain the allergen state + prep rule.
  const e = food.allergenGroup ? exposures.find((x) => x.group === food.allergenGroup) : undefined;
  let tail = "";
  let sources: SourceKey[] = [];
  if (e?.status === "reacted" && food.allergenGroup) {
    const g = lowerFirst(ALLERGEN_LABELS[food.allergenGroup]);
    return {
      fact: fact("avoid", food.minAgeMonths, "You logged a reaction to " + g + " — it's on the avoid list until you clear it."),
      sources: [],
      sentence: name + ": on your avoid list — you logged a reaction to " + g + ".",
    };
  }
  if (e?.status === "observing" && food.allergenGroup) {
    const g = lowerFirst(ALLERGEN_LABELS[food.allergenGroup]);
    tail = " — still watching " + g + " (day " + Math.min(OBSERVATION_DAYS, Math.max(1, Math.round((Date.now() - Date.parse(e.firstTriedDate)) / 86400000) + 1)) + " of " + OBSERVATION_DAYS + "): keep portions small.";
    sources = ["AAP"];
  } else if (!e && food.allergenGroup) {
    tail = " — first taste: start with ½ tsp early in the day and watch closely.";
    sources = food.allergenGroup === "peanut" || food.allergenGroup === "egg" ? ["AAP", "LEAP"] : ["AAP"];
  } else if (e?.status === "cleared" && food.allergenGroup) {
    tail = " — " + lowerFirst(ALLERGEN_LABELS[food.allergenGroup]) + " is cleared, so keep it in rotation 2–3 times a week.";
  }
  const note = (choking ? choking + " " : "") + tail.replace(/^ — /, "");
  return {
    fact: fact("yes", food.minAgeMonths, note.trim()),
    sources,
    sentence: name + ": yes, from " + food.minAgeMonths + " months" + (choking ? " — " + choking : tail) + ".",
  };
}

/**
 * Compatibility helper: one food, one verdict — used by tests and any UI
 * that wants a plain fact (with sources) without the sentence.
 */
export function canEatFact(
  foodId: string,
  ctx: { ageMonths: number; allergenAvoid: AllergenGroup[]; exposures: AllergenExposure[] },
): FoodFact & { sources: SourceKey[] } {
  const f = foodIndex().get(foodId);
  if (!f) {
    return { foodId, verdict: "avoid", note: "I don't know that food yet.", sources: [] };
  }
  const profile: BabyProfile = {
    name: "baby",
    birthDate: "2026-01-01",
    feedingApproach: "puree",
    dietStyle: "none",
    allergenAvoid: ctx.allergenAvoid,
    dislikedFoodIds: [],
    likedFoodIds: [],
    units: "us",
  };
  const a = answerFood(f, profile, ctx.exposures, ctx.ageMonths);
  return { ...a.fact, sources: a.sources };
}

const SUGGESTIONS: Record<AgentIntent["kind"], string[]> = {
  swap_slot: ["Swap dinner", "What's for lunch?", "Start the day over"],
  reject_current: ["Swap lunch", "No more broccoli", "What's for dinner?"],
  prefer_food: ["Swap lunch", "What's for dinner?", "We have sweet potato"],
  avoid_food: ["Swap lunch", "What's for dinner?", "We have zucchini"],
  swap_all: ["What's for lunch?", "Swap dinner", "Log lunch: loved it"],
  log_meal: ["Log dinner: tried some", "Can she have strawberries?", "What's for snack?"],
  reaction: ["What's for dinner?", "Is yogurt ok?", "Swap lunch"],
  clear_allergen: ["What's the next allergen?", "What's for lunch?", "Swap dinner"],
  pantry_add: ["What's for dinner?", "We have sweet potato", "Swap lunch"],
  pantry_remove: ["What's for dinner?", "Add apples to pantry", "Swap lunch"],
  like: ["Swap lunch", "What's for dinner?", "Log lunch: loved it"],
  dislike: ["Swap lunch", "What's for dinner?", "Log lunch: loved it"],
  can_eat: ["Is peanut butter ok?", "Is yogurt ok?", "What's the next allergen?"],
  plan_question: ["Why this?", "What's for dinner?", "What's the next allergen?"],
  help: [...EXAMPLE_COMMANDS],
  question: ["Swap lunch", "Log lunch: loved it", "Can she have strawberries?"],
};

export function resolveAgentTurn(
  input: AgentTurnInput,
  intent: AgentIntent,
  opts: { parsedBy?: "llm" | "fallback" } = {},
): AgentReply {
  const now = input.now ?? new Date();
  const foods = foodIndex();
  const { profile, plan } = input;
  const today = localIsoDate(now);
  const ageMonths = ageMonthsFor(profile, now);
  const withDefaults = (
    r: Omit<AgentReply, "intent" | "parsedBy" | "suggestions" | "actions"> & {
      suggestions?: string[];
      actions?: AgentAction[];
    },
  ): AgentReply => ({
    intent: intent.kind,
    parsedBy: opts.parsedBy ?? "fallback",
    suggestions: SUGGESTIONS[intent.kind],
    ...r,
    actions: r.actions ?? [],
  });
  const clarify = (message: string, suggestions: string[]): AgentReply =>
    withDefaults({ message, actions: [{ type: "answer", topic: "clarify" }], suggestions });
  const foodList = (ids: string[]): string => ids.map((id) => lowerFirst(foodDisplayName(foods.get(id) ?? ({ name: id } as Food)))).join(", ");
  const recipeIds = (ids: string[]) => Array.from(new Set(ids.filter((id) => RECIPES.some((r) => r.id === id))));
  const foodIdsOf = (recipeId: string | null, fallback: string[]): string[] => {
    const r = recipeId ? RECIPES.find((x) => x.id === recipeId) : null;
    return r && r.ingredients.length ? r.ingredients.map((i) => i.foodId) : fallback;
  };

  const adjust = (ai: AdjustIntent): AgentReply => {
    if (!plan) {
      return withDefaults({ message: NO_PLAN_MESSAGE, actions: [{ type: "regenerate" }], suggestions: SUGGESTIONS.swap_slot });
    }
    const r = applyIntent({ text: input.text, profile, plan, history: input.history, exposures: input.exposures }, ai);
    const slotsChanged = Object.keys(r.changes) as MealSlot[];
    const actions: AgentAction[] = [];
    let message = r.message;
    if (ai.kind === "swap_slot") {
      actions.push({ type: "swap", slot: ai.slot ?? "all" });
      if (!r.refused) {
        message =
          slotsChanged.length === 1
            ? cap(slotsChanged[0]) + " is now " + recipeName(r.changes[slotsChanged[0]]?.recipeId) + ". " + cap(r.changes[slotsChanged[0]]?.reason ?? "")
            : "Reworked " + slotsChanged.length + " meals: " + slotsChanged.map((s) => lowerFirst(MEAL_SLOT_LABELS[s]) + " is " + recipeName(r.changes[s]?.recipeId)).join(", ") + ".";
      }
    } else if (ai.kind === "reject_current") {
      actions.push({ type: "reject", slot: ai.slot });
      if (!r.refused) {
        const oldFood = keyFoodName(plan.meals[ai.slot]?.recipeId ?? null, [], foods);
        message = "Noted — " + (oldFood ?? lowerFirst(MEAL_SLOT_LABELS[ai.slot])) + " gets a rest for a bit. " + cap(lowerFirst(MEAL_SLOT_LABELS[ai.slot])) + " is now " + recipeName(r.changes[ai.slot]?.recipeId) + ".";
      }
    } else if (ai.kind === "swap_all") {
      actions.push({ type: "swap", slot: "all" });
    } else if (ai.kind === "prefer_food" || ai.kind === "avoid_food") {
      const targets = ai.slot ? [ai.slot] : slotsChanged;
      actions.push({ type: ai.kind === "prefer_food" ? "prefer" : "avoid", slots: targets, foodIds: ai.foodIds });
      if (!r.refused && ai.kind === "prefer_food" && slotsChanged.length === 1) {
        message = cap(r.message) + " " + cap(lowerFirst(MEAL_SLOT_LABELS[slotsChanged[0]])) + " is now " + recipeName(r.changes[slotsChanged[0]]?.recipeId) + ".";
      } else if (!r.refused) {
        message = r.message;
      }
    }
    return withDefaults({
      message,
      actions,
      ...(Object.keys(r.changes).length ? { changes: r.changes } : {}),
      ...(r.refused ? { refused: true } : {}),
    });
  };

  switch (intent.kind) {
    case "swap_slot":
      return adjust({ kind: "swap_slot", slot: intent.slot, reason: input.text });
    case "reject_current":
      return adjust({ kind: "reject_current", slot: intent.slot, reason: input.text });
    case "swap_all":
      return adjust({ kind: "swap_all", reason: input.text });
    case "prefer_food":
    case "avoid_food": {
      if (intent.foodIds.length === 0) {
        return clarify(
          "Which food did you mean? Try \"no dairy at dinner\" or \"we have zucchini and chicken\".",
          ["No dairy at dinner", "We have zucchini and chicken", "Swap lunch"],
        );
      }
      return adjust({ kind: intent.kind, slot: intent.slot, foodIds: intent.foodIds, reason: input.text });
    }

    case "log_meal": {
      const slot: LogSlot = intent.slot === "extra" ? "extra" : intent.slot ?? currentSlot(now) ?? "extra";
      const pick = slot === "extra" ? null : pickFor(plan, slot);
      const recipeId = pick?.recipeId ?? null;
      const mentioned = recipeIds(intent.foodIds);
      const foodIds = recipeId ? foodIdsOf(recipeId, []) : mentioned;
      const prior = input.logs.filter((l) => l.date !== today || l.mealSlot !== slot);
      const message = logMessage(intent.amount, keyFoodName(recipeId, foodIds, foods), prior, recipeId, foodIds);
      const action: AgentAction = { type: "log", slot, amount: intent.amount, recipeId, foodIds, ...(intent.note ? { note: intent.note } : {}) };
      return withDefaults({ message, actions: [action] });
    }

    case "reaction": {
      let group = intent.group;
      if (!group) {
        const namedSlot = findSlot(input.text);
        group =
          pickFor(plan, namedSlot)?.introducesAllergen ??
          [...input.exposures].filter((e) => e.status === "observing").sort((a, b) => b.firstTriedDate.localeCompare(a.firstTriedDate))[0]?.group ??
          MEAL_SLOTS.map((s) => pickFor(plan, s)?.introducesAllergen).find((g): g is AllergenGroup => !!g) ??
          null;
      }
      if (!group) {
        const observing = input.exposures.filter((e) => e.status === "observing").map((e) => e.group);
        const chips = [...observing, ...ALLERGEN_GROUPS.filter((g) => !profile.allergenAvoid.includes(g))]
          .filter((g, i, arr) => arr.indexOf(g) === i)
          .slice(0, 3)
          .map((g) => "Reaction to " + lowerFirst(ALLERGEN_LABELS[g].split(" (")[0]));
        return clarify("Which food do you think caused it? Tell me and I'll add it to the avoid list so every plan skips it.", chips);
      }
      const action: AgentAction = { type: "reaction", group, ...(intent.note ? { note: intent.note } : {}) };
      const label = lowerFirst(ALLERGEN_LABELS[group].split(" (")[0]);
      return withDefaults({
        message:
          "If your baby shows signs of a serious reaction — swelling, difficulty breathing, repeated vomiting — call emergency services now. Otherwise: I'll put " +
          label +
          " on the avoid list so every plan skips it. All good to do that?",
        actions: [],
        needsConfirmation: action,
      });
    }

    case "clear_allergen": {
      let group = intent.group;
      if (!group) {
        group =
          awaitingVerdict(input.exposures, now)[0]?.group ??
          [...input.exposures].filter((e) => e.status === "observing").sort((a, b) => b.firstTriedDate.localeCompare(a.firstTriedDate))[0]?.group ??
          null;
      }
      if (!group) {
        const chips = ALLERGEN_GROUPS.filter((g) => !profile.allergenAvoid.includes(g) && !input.exposures.some((e) => e.group === g && e.status === "cleared"))
          .slice(0, 3)
          .map((g) => cap(lowerFirst(ALLERGEN_LABELS[g].split(" (")[0])) + " went fine");
        return clarify("Which food went well? Nothing is mid-watch right now — tell me the food and I'll mark it cleared.", chips);
      }
      const action: AgentAction = { type: "clear_allergen", group };
      const label = lowerFirst(ALLERGEN_LABELS[group].split(" (")[0]);
      return withDefaults({
        message: cap(label) + " went well — I'll mark it cleared and keep it in rotation 2–3 times a week. All good to do that?",
        actions: [],
        needsConfirmation: action,
      });
    }

    case "pantry_add":
    case "pantry_remove": {
      const ids = intent.foodIds.filter((id) => foods.has(id));
      if (ids.length === 0) return clarify("Which food? Try \"add strawberries to pantry\" or \"we're out of rice\".", ["Add strawberries to pantry", "We're out of rice", "What's for dinner?"]);
      const names = cap(foodList(ids));
      return withDefaults({
        message: intent.kind === "pantry_add" ? "Pantry updated — added " + names + "." : "Pantry updated — " + names + " marked as out.",
        actions: [{ type: intent.kind, foodIds: ids }],
      });
    }

    case "like":
    case "dislike": {
      const ids = intent.foodIds.filter((id) => foods.has(id));
      if (ids.length === 0) return clarify("Which food? Try \"she loves sweet potato\" or \"he hates banana\".", ["She loves sweet potato", "He hates banana", "What's for dinner?"]);
      const names = foodList(ids);
      return withDefaults({
        message:
          intent.kind === "like"
            ? "Noted — " + profile.name + " loves " + names + ". I'll bring it round more often."
            : "Noted — " + profile.name + " doesn't like " + names + ". I'll give it a rest and try it in a new combo later.",
        actions: [{ type: intent.kind, foodIds: ids }],
      });
    }

    case "can_eat": {
      const targets = intent.foodIds.map((id) => foods.get(id)).filter((f): f is Food => !!f);
      if (targets.length === 0) return clarify("Which food do you mean? Try \"Can she have strawberries?\"", ["Can she have strawberries?", "Is honey ok?", "Is peanut butter ok?"]);
      const answers = targets.slice(0, 3).map((f) => answerFood(f, profile, input.exposures, ageMonths));
      const sources = Array.from(new Set(answers.flatMap((a) => a.sources)));
      const facts = answers.map((a) => a.fact);
      const message = answers.map((a) => a.sentence).join(" ");
      return withDefaults({
        message,
        actions: [{ type: "answer", topic: "can_eat", foodIds: targets.map((f) => f.id), sources, facts }],
      });
    }

    case "plan_question": {
      const topic = intent.topic ?? (WHY_RE.test(input.text) ? "why" : "whats_for");
      if (topic === "next_allergen") {
        const next = nextToIntroduce(input.exposures, profile.allergenAvoid);
        const watching = input.exposures.find((e) => e.status === "observing");
        let message: string;
        if (next) {
          message =
            "Next up: " + lowerFirst(ALLERGEN_LABELS[next].split(" (")[0]) + ". Introduce it on its own day — start with ½ tsp early in the day and watch closely, then keep serving it 2–3 times a week once it's fine.";
        } else if (watching) {
          message =
            "You're still watching " + lowerFirst(ALLERGEN_LABELS[watching.group].split(" (")[0]) + " — let its window close before starting another new allergen.";
        } else {
          message = "Every allergen on the list is tried or on your avoid list — nice work.";
        }
        return withDefaults({ message, actions: [{ type: "answer", topic: "next_allergen", sources: ["AAP"] }] });
      }
      if (!plan) {
        return withDefaults({
          message: NO_PLAN_MESSAGE,
          actions: [{ type: "answer", topic: topic === "why" ? "why" : "whats_for" }],
          suggestions: ["Set the table", "Can she have strawberries?", "What's the next allergen?"],
        });
      }
      const namedSlot = intent.slot ?? findSlot(input.text);
      if (topic === "why") {
        const slot = namedSlot ?? currentSlot(now) ?? MEAL_SLOTS.find((s) => plan.meals[s]) ?? null;
        const pick = pickFor(plan, slot);
        if (!pick) return withDefaults({ message: "Nothing planned for " + (slot ? lowerFirst(MEAL_SLOT_LABELS[slot]) : "today") + " yet.", actions: [{ type: "answer", topic: "why" }] });
        const r = RECIPES.find((x) => x.id === pick.recipeId);
        const why = pick.safetyNotes.length ? pick.reason + " " + pick.safetyNotes.join(" ") : pick.reason;
        return withDefaults({
          message: (slot ? cap(lowerFirst(MEAL_SLOT_LABELS[slot])) + " is " + (r?.name ?? "that") + " because " + lowerFirst(why) : "That's because " + lowerFirst(why)),
          actions: [{ type: "answer", topic: "why", ...(pick.introducesAllergen ? { sources: ["AAP"] } : {}) }],
        });
      }
      if (namedSlot) {
        const pick = pickFor(plan, namedSlot);
        const r = pick ? RECIPES.find((x) => x.id === pick.recipeId) : null;
        return withDefaults({
          message: pick ? cap(lowerFirst(MEAL_SLOT_LABELS[namedSlot])) + " is " + (r?.name ?? pick.recipeId) + "." : "Nothing planned for " + lowerFirst(MEAL_SLOT_LABELS[namedSlot]) + " yet — " + (plan.slotNotes?.[namedSlot] ?? "no safe candidate under your rules") + ".",
          actions: [{ type: "answer", topic: "whats_for", ...(pick?.introducesAllergen ? { sources: ["AAP"] } : {}) }],
        });
      }
      const parts = SLOT_ORDER.filter((s) => plan.meals[s]).map((s) => lowerFirst(MEAL_SLOT_LABELS[s]) + " is " + recipeName(plan.meals[s]?.recipeId));
      if (parts.length === 0) {
        return withDefaults({
          message: "Today's table is empty under your current rules — " + (Object.values(plan.slotNotes ?? {})[0] ?? "no safe candidate") + ".",
          actions: [{ type: "answer", topic: "whats_for" }],
          suggestions: ["Why this?", "Loosen filters", "Can she have strawberries?"],
        });
      }
      return withDefaults({ message: cap(parts.join(", ")) + ".", actions: [{ type: "answer", topic: "whats_for" }] });
    }

    case "help":
      return withDefaults({
        message:
          "I can swap a meal, cook around what you have, log how a meal went, answer \"can she have X?\", and keep tabs on allergens. Tap a chip or just tell me.",
        actions: [{ type: "answer", topic: "help" }],
        suggestions: [...EXAMPLE_COMMANDS],
      });

    case "question":
    default:
      return withDefaults({
        message: "I can swap a meal, log how it went, or answer a food question — what would you like?",
        actions: [{ type: "answer", topic: "clarify" }],
      });
  }
}

// ---------------- narration (optional polish) ----------------

/** Let the model warm up the deterministic message. Falls back to it on any failure. */
export async function narrateAgentTurn(reply: AgentReply, text: string, env: Record<string, string | undefined> = {}): Promise<string> {
  const deterministic = reply.message;
  const apiKey = envOr("DEEPSEEK_API_KEY", env, "");
  if (!apiKey || apiKey.startsWith("PLACEHOLDER")) return deterministic;
  if (reply.needsConfirmation || reply.intent === "can_eat" || reply.refused) return deterministic;
  const s = await deepSeekChat(
    "You rephrase a baby meal-plan helper's reply for a tired parent. Warm, direct, under 45 words, no emojis, no exclamation marks, no medical advice, no new facts. Keep every name, number and safety sentence in the provided reply exactly. Output only the sentences.",
    "Reply: " + deterministic + "\nParent said: " + text.slice(0, 300),
    { temperature: 0.5, timeoutMs: 6000, maxChars: 320 },
    env,
  );
  return s ?? deterministic;
}
