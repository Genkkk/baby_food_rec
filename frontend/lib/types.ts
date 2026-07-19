// Response types for the baby-food-rec backend.
// Shapes are derived from the FastAPI routers + pydantic schemas in
// backend/app/ (verified 2026-07-06). See lib/api.ts for the API surface.

export interface User {
  id: number;
  phone: string;
  nickname: string | null;
  /**
   * Membership tier (billing v2). Optional so existing `auth_user` localStorage
   * JSON written before this field existed still validates in `readStoredUser`.
   * The `/auth/sms/login` response also omits it today; refresh flow can re-hydrate.
   */
  tier?: MembershipTier;
  /** ISO timestamp; null/absent when the user is on the free tier. */
  membership_expires_at?: string | null;
}

export interface Baby {
  id: number;
  name: string;
  birth_date: string;
  age_months: number;
  gender: string | null;
}

export interface Allergens {
  confirmed: string[];
  avoidance: string[];
}

export interface Preferences {
  liked: string[];
  disliked: string[];
}

/**
 * Lightweight ingredient row for picker suggestions + tried-name lookup.
 * Mirrors `GET /api/ingredients` (P5c Task 1). `allergen_group` is null when
 * the ingredient is not part of a known allergen group (most foods).
 */
export interface Ingredient {
  id: number;
  name: string;
  category: string;
  allergen_group: string | null;
}

/**
 * A baby's first-tried record for one ingredient (read-only on the profile).
 * `status` matches the backend enum (`BabyTriedIngredientStatus`):
 *   - observing_3d — within the 3-day observation window after first exposure
 *   - cleared       — observation cleared with no adverse reaction
 *   - had_reaction  — a reaction was recorded during observation
 */
export interface TriedIngredient {
  ingredient_id: number;
  first_tried_date: string;
  status: "observing_3d" | "cleared" | "had_reaction";
}

/**
 * A recipe pick in its summary form — the shape the recommend pipeline returns
 * for each meal slot (recipe summary built in P5b Task 3). `texture` is null
 * when the recipe has no texture recorded; `tags` may be empty.
 */
export interface MealPick {
  recipe_id: number;
  name: string;
  texture: string | null;
  prep_min: number;
  cook_min: number;
  tags: string[];
}

/** A single day's plan: maps each meal slot to a recipe pick (or null when empty). */
export interface DailyMeals {
  [meal: string]: MealPick | null;
}

export interface RecommendResponse {
  meals: DailyMeals;
  llm_explanation: string | null;
  /**
   * Tier-aware alias of `remaining_today` (billing v2: cap depends on the
   * user's effective tier — free=3, vip=50). 0 → the next call 402s.
   */
  remaining_free_calls: number;
}

export interface ByIngredientsResponse extends RecommendResponse {
  missing: string[];
}

/**
 * Membership tier (billing v2). Backend stores as a string column
 * (`models/account.User.tier`); the `/auth` refresh flow does NOT include it
 * in the token — it's re-read from the DB on every authenticated request so a
 * freshly-paid upgrade is visible without re-login.
 */
export type MembershipTier = "free" | "vip";

/**
 * Purchasable plan row. The backend (`billing/plans.py`) is the single source
 * of truth for `price_fen` / `period_days` — the client never sends an amount.
 */
export interface Plan {
  plan_id: string; // "monthly" | "yearly"
  label: string; // 月卡 / 年卡
  price_fen: number; // 1800 / 12800
  period_days: number; // 30 / 365
}

/**
 * `GET /api/membership/status` body. `daily_quota` is tier-aware (3 / 50);
 * `remaining_today` is `max(0, daily_quota - today_usage_count)`.
 */
export interface MembershipStatusResponse {
  tier: MembershipTier;
  is_vip: boolean;
  expires_at: string | null;
  daily_quota: number;
  remaining_today: number;
  plans: Plan[];
}

/** Membership order row (created + listed server-side; paid via `payOrder`). */
export interface Order {
  order_no: string;
  plan_id: string;
  amount_fen: number;
  status: "pending" | "paid" | "cancelled" | "refunded";
  paid_at: string | null;
}

/**
 * `POST /api/membership/orders/{order_no}/pay` body. Mock gateway is
 * self-service (synchronous), so `status` is always `"paid"` on success;
 * real gateways would instead return a `pay_url` for client-side redirect.
 */
export interface PayResponse {
  status: string;
  membership: { tier: MembershipTier; expires_at: string | null };
}
