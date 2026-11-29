/**
 * TinyTable domain schema.
 *
 * The single source of truth shared by the food/recipe database
 * (src/data/*), the safety engine (safety.ts), the recommendation agent
 * (agent.ts) and the UI. Pure data + pure functions — no framework imports
 * so everything is unit-testable in isolation.
 */

/** US "Big 9" allergens (FASTER Act 2021 added sesame). */
export type AllergenGroup =
  | "milk"
  | "egg"
  | "peanut"
  | "tree_nut"
  | "wheat"
  | "soy"
  | "sesame"
  | "fish"
  | "shellfish";

export const ALLERGEN_GROUPS: readonly AllergenGroup[] = [
  "milk",
  "egg",
  "peanut",
  "tree_nut",
  "wheat",
  "soy",
  "sesame",
  "fish",
  "shellfish",
] as const;

export const ALLERGEN_LABELS: Record<AllergenGroup, string> = {
  milk: "Milk (dairy)",
  egg: "Egg",
  peanut: "Peanut",
  tree_nut: "Tree nuts",
  wheat: "Wheat (gluten)",
  soy: "Soy",
  sesame: "Sesame",
  fish: "Fish",
  shellfish: "Shellfish",
};

export type FoodCategory =
  | "grain"
  | "vegetable"
  | "fruit"
  | "meat"
  | "fish"
  | "dairy"
  | "legume"
  | "egg"
  | "nut_seed"
  | "fat_oil"
  | "herb_spice"
  | "pantry";

export const CATEGORY_LABELS: Record<FoodCategory, string> = {
  grain: "Grains",
  vegetable: "Vegetables",
  fruit: "Fruits",
  meat: "Meat",
  fish: "Fish & seafood",
  dairy: "Dairy",
  legume: "Legumes",
  egg: "Eggs",
  nut_seed: "Nuts & seeds",
  fat_oil: "Fats & oils",
  herb_spice: "Herbs & spices",
  pantry: "Pantry staples",
};

/**
 * Choking hazard classification.
 * - none: safe when served in the recipe's texture
 * - needs_processing: must be puréed/mashed/grated (e.g. raw carrot, nuts)
 * - age_shape_rule: safe only with a specific cut/shape at young ages
 *   (grapes, cherry tomatoes, hot dogs — see `shapeRule`)
 */
export type ChokingHazard = "none" | "needs_processing" | "age_shape_rule";

export interface Nutrition {
  kcal: number;
  proteinG: number;
  carbG: number;
  fatG: number;
  fiberG: number;
  ironMg: number;
  calciumMg: number;
  zincMg: number;
  vitCMg: number;
  vitDUg: number;
  /** Vitamin A as RAE micrograms. */
  vitAUg: number;
  /** Omega-3 fatty acids (EPA+DHA or ALA where noted), grams. */
  omega3G: number;
  cholineMg: number;
  potassiumMg: number;
  vitaminEMg: number;
}

export interface Food {
  /** kebab-case stable id, referenced by recipes */
  id: string;
  name: string;
  category: FoodCategory;
  /** minimum age in completed months */
  minAgeMonths: number;
  allergenGroup: AllergenGroup | null;
  chokingHazard: ChokingHazard;
  /** For age_shape_rule foods: the exact safe serving shape. */
  shapeRule?: string;
  /** Per 100 g edible portion (cooked where applicable). All fields optional. */
  nutrition: Partial<Nutrition>;
  /** Flag for iron-rich first foods (AAP emphasis). */
  ironRich?: boolean;
  /** Free-text safety / prep note surfaced in the UI. */
  notes?: string;
  tags?: string[];
}

export type Texture = "puree" | "mash" | "soft_pieces" | "chunks" | "finger_food";

export const TEXTURE_LABELS: Record<Texture, string> = {
  puree: "Smooth purée",
  mash: "Soft mash",
  soft_pieces: "Soft pieces",
  chunks: "Chunky",
  finger_food: "Finger food",
};

export type MealSlot = "breakfast" | "lunch" | "dinner" | "snack";

export const MEAL_SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
};

/** Display order of the four plan slots across the day. */
export const SLOT_ORDER: readonly MealSlot[] = ["breakfast", "lunch", "snack", "dinner"];

/** Typical local clock windows per slot — drive "meal time" nudges and slot states. */
export const SLOT_WINDOWS: Record<MealSlot, { start: string; end: string }> = {
  breakfast: { start: "07:00", end: "10:00" },
  lunch: { start: "11:30", end: "14:00" },
  snack: { start: "15:30", end: "17:00" },
  dinner: { start: "17:30", end: "19:30" },
};


/** Feeding stages mapped to completed months. */
export type StageId = 1 | 2 | 3 | 4;

export interface StageInfo {
  id: StageId;
  name: string;
  minAgeMonths: number;
  maxAgeMonths: number;
  textures: Texture[];
  blurb: string;
}

export type FeedingApproach = "puree" | "blw" | "mixed";

export type DietStyle =
  | "none"
  | "vegetarian"
  | "vegan"
  | "pescatarian"
  | "halal"
  | "kosher"
  | "gluten_free";

export const DIET_STYLE_LABELS: Record<DietStyle, string> = {
  none: "No restrictions",
  vegetarian: "Vegetarian",
  vegan: "Vegan",
  pescatarian: "Pescatarian",
  halal: "Halal",
  kosher: "Kosher",
  gluten_free: "Gluten-free",
};

export interface RecipeIngredient {
  foodId: string;
  /** The ingredient line as the source wrote it (e.g. "cherry tomatoes, quartered"). */
  item?: string;
  /** e.g. "1/2 cup (60 g)" US customary first, metric in parens. */
  amountUs: string;
  amountMetric: string;
}

export interface Recipe {
  id: string;
  name: string;
  minAgeMonths: number;
  maxAgeMonths: number;
  stage: StageId;
  texture: Texture;
  /** Which meal slots this recipe can fill. */
  mealSlots: MealSlot[];
  /** Feeding approaches this recipe suits. */
  approach: FeedingApproach[];
  /** Minutes as stated by the source; 0 with `timeNotStated` when the source gives none. */
  prepMin: number;
  cookMin: number;
  /** True when the source states no prep/cook time (show "Time not stated", never "0 min"). */
  timeNotStated?: boolean;
  /** Batch size in servings when the source states a number (omitted = not stated). */
  servingsPerBatch?: number;
  /** The source's own servings wording, e.g. "4 baby portions". */
  servingsText?: string;
  steps: string[];
  ingredients: RecipeIngredient[];
  nutritionPerServing: Partial<Nutrition>;
  /** Serving / BLW-shape / storage tips. */
  tips?: string[];
  tags: string[];
  /** @deprecated never set by the sourced library; use `source`. */
  sourceNote?: string;
  /** Where this recipe comes from (owner rule: every recipe is sourced). */
  source: RecipeSource;
  /** The source's own age/stage label, e.g. "7 to 9 months". */
  sourceStage?: string;
  /** The same recipe published elsewhere (other publishers or stage versions). */
  alsoIn?: RecipeAlsoIn[];
}

export interface RecipeSource {
  publisher: string;
  title: string;
  url: string;
  /** ISO date the page was opened. */
  accessed: string;
  /** PDF page reference, e.g. "PDF page 64 (printed page 65)". */
  page?: string | null;
}

export interface RecipeAlsoIn {
  publisher: string;
  title?: string;
  url: string;
  page?: string | null;
  /** Stage label at that link, e.g. "10 to 12 months". */
  stage?: string;
}

export interface BabyProfile {
  name: string;
  birthDate: string; // ISO yyyy-mm-dd
  feedingApproach: FeedingApproach;
  dietStyle: DietStyle;
  /** Confirmed or suspected allergies — hard blocked everywhere. */
  allergenAvoid: AllergenGroup[];
  dislikedFoodIds: string[];
  likedFoodIds: string[];
  units: "us" | "metric";
  /** Texture step on the 9-month ladder (TT-22): 1 mash · 2 soft pieces · 3 finger food. */
  textureStep?: 1 | 2 | 3;
  /** Weeknight time budget in minutes (TT-26). */
  timeBudget?: 10 | 20 | 40;
}

/** Transient life modes that change what gets planned (TT-21, TT-24). */
export type AppMode = "sick" | "travel";

export type ExposureStatus = "untried" | "observing" | "cleared" | "reacted";

export interface AllergenExposure {
  group: AllergenGroup;
  /** ISO date of first introduction */
  firstTriedDate: string;
  status: Exclude<ExposureStatus, "untried">;
  /** Free-text note from the parent (US-23), e.g. "hives on cheeks 20 min after". */
  note?: string;
  /** ISO date the status was last changed (reaction / cleared). */
  resolvedAt?: string;
  /** ISO date a meal containing this group was last served (maintenance, TT-12). */
  lastServedDate?: string;
}

/** A rule-engine verdict for one candidate recipe. */
export interface SafetyVerdict {
  blocked: boolean;
  /** Violation codes, e.g. "honey_under_12m". */
  codes: string[];
  /** Human-readable notes to surface to the parent. */
  messages: string[];
  /** Warn-level notes (not blocking, but show them). */
  warnings: string[];
}

export interface PlanPick {
  recipeId: string;
  /** Why the agent picked this (1–2 short sentences). */
  reason: string;
  /** Warn-level safety notes for this pick. */
  safetyNotes: string[];
  /** Allergen group this meal introduces for the first time, if any. */
  introducesAllergen: AllergenGroup | null;
}

export interface DayPlan {
  date: string; // ISO date planned for
  meals: Partial<Record<MealSlot, PlanPick | null>>;
  /** One-line day summary from the agent. */
  summary: string;
  /** Stage the plan was generated for. */
  stageId: StageId;
  /**
   * Plain-English reason per empty slot (US-13): which filter left no safe
   * candidate, e.g. "vegan" or "no recipe for snack at 7 months".
   */
  slotNotes?: Partial<Record<MealSlot, string>>;
}

export interface PlanHistoryEntry {
  date: string;
  mealSlot: MealSlot;
  recipeId: string;
  action: "served" | "swapped" | "rejected";
}

// ---------- Meal logging (the "how did it go?" side of the table) ----------

/** One-tap verdict on a meal. */
export type LogAmount = "loved" | "some" | "none";

/** Slots a log can sit in: the four plan slots plus ad-hoc "extra" meals. */
export type LogSlot = MealSlot | "extra";

/**
 * A meal the baby actually ate (or refused). Logs are the parent's record of
 * what really happened; the planner and the agent read them to adapt.
 */
export interface MealLog {
  id: string;
  /** ISO date the meal happened (local date). */
  date: string;
  mealSlot: LogSlot;
  /** Recipe id when the meal came from a plan; null for ad-hoc meals. */
  recipeId: string | null;
  /** Foods actually served (recipe ingredients or the parent's picks). */
  foodIds: string[];
  amount: LogAmount;
  /** True when the parent flagged a reaction (rash, vomiting, ...). */
  reaction: boolean;
  reactionNote?: string;
  /** Free-text note ("loved the texture, spat the peas"). */
  note?: string;
  /** ISO timestamp of creation. */
  createdAt: string;
}
