import type {
  Allergens,
  Baby,
  ByIngredientsResponse,
  Ingredient,
  MembershipStatusResponse,
  Order,
  PayResponse,
  Preferences,
  RecommendResponse,
  TriedIngredient,
  User,
} from "./types";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

/**
 * Error thrown when the backend returns a non-OK response.
 * `status` is the HTTP status code; `message` is a human-readable summary —
 * for FastAPI's `{"detail": "..."}` envelope the parsed detail string, for
 * validation errors the first `msg`, otherwise the raw body text (or
 * `statusText` as a last resort).
 */
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * Thin fetch wrapper that:
 *  - prefixes {@link API_BASE} to `path`,
 *  - injects `Authorization: Bearer <token>` when a JWT is present in
 *    `localStorage` (browser only; no-op on SSR),
 *  - sets `Content-Type: application/json` for requests with a body,
 *  - parses the JSON response on 2xx, or throws {@link ApiError} otherwise.
 *
 * `fetch` is referenced indirectly so tests (and SSR) can stub `globalThis.fetch`.
 */
export async function apiFetch<T>(
  path: string,
  opts: RequestInit = {},
): Promise<T> {
  const headers = new Headers(opts.headers);

  if (typeof window !== "undefined") {
    const token = window.localStorage.getItem("token");
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  if (opts.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE}${path}`, { ...opts, headers });

  if (!res.ok) {
    let detail = "";
    try {
      detail = await res.text();
    } catch {
      // ignore body read errors; fall through to status-text fallback below
    }
    throw new ApiError(
      res.status,
      resolveErrorMessage(detail) ||
        res.statusText ||
        `Request failed: ${res.status}`,
    );
  }

  return (await res.json()) as T;
}

/**
 * Extracts a human-readable message from a response body for `ApiError`.
 *
 * FastAPI envelopes errors as `{"detail": "..."}` (the value may itself be a
 * list of validation error objects with a `msg` field). We parse the envelope
 * and return the clean message so callers can show it directly; for any other
 * shape we return the raw body verbatim, and for an empty body we return an
 * empty string so the caller can fall back to `statusText`.
 */
function resolveErrorMessage(body: string): string {
  const trimmed = body.trim();
  if (!trimmed) return "";

  try {
    const parsed: unknown = JSON.parse(trimmed);

    // FastAPI HTTPException / Starlette error: {"detail": "..."}
    if (
      parsed !== null &&
      typeof parsed === "object" &&
      "detail" in parsed
    ) {
      const detail = (parsed as { detail: unknown }).detail;

      // Validation errors come back as a list of {msg, ...} objects.
      if (Array.isArray(detail) && detail.length > 0) {
        const first = detail[0];
        if (first && typeof first === "object" && "msg" in first) {
          return String((first as { msg: unknown }).msg);
        }
      }

      if (typeof detail === "string" && detail.length > 0) return detail;
    }

    // Non-envelope JSON: surface it readably rather than as "[object Object]".
    return trimmed;
  } catch {
    // Not JSON — return the raw text verbatim.
    return trimmed;
  }
}

export const api = {
  // Auth
  sendCode: (phone: string) =>
    apiFetch<{ sent: boolean; code?: string }>("/auth/sms/send", {
      method: "POST",
      body: JSON.stringify({ phone }),
    }),
  login: (phone: string, code: string) =>
    apiFetch<{ token: string; user: User }>("/auth/sms/login", {
      method: "POST",
      body: JSON.stringify({ phone, code }),
    }),
  refresh: () =>
    apiFetch<{ token: string }>("/auth/refresh", { method: "POST" }),

  // Baby
  getBaby: () => apiFetch<Baby>("/api/baby"),
  createBaby: (data: {
    name: string;
    birth_date: string;
    gender?: string;
  }) =>
    apiFetch<Baby>("/api/baby", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  updateBaby: (data: {
    name?: string;
    birth_date?: string;
    gender?: string | null;
  }) =>
    apiFetch<Baby>("/api/baby", {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  // Allergens / Preferences
  getAllergens: () => apiFetch<Allergens>("/api/baby/allergens"),
  putAllergens: (data: Allergens) =>
    apiFetch<Allergens>("/api/baby/allergens", {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  getPreferences: () => apiFetch<Preferences>("/api/baby/preferences"),
  putPreferences: (data: Preferences) =>
    apiFetch<Preferences>("/api/baby/preferences", {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  // Ingredients + tried-ingredients (P5c Task 3 — profile pickers + tried list)
  getIngredients: () => apiFetch<Ingredient[]>("/api/ingredients"),
  getTriedIngredients: () =>
    apiFetch<TriedIngredient[]>("/api/baby/tried-ingredients"),

  // Recommend
  getToday: () => apiFetch<RecommendResponse>("/api/recommend/today"),
  regenerateToday: () =>
    apiFetch<RecommendResponse>("/api/recommend/today/regenerate", {
      method: "POST",
    }),
  swap: (meal: string, exclude_recipe_id: number) =>
    apiFetch<RecommendResponse>("/api/recommend/swap", {
      method: "POST",
      body: JSON.stringify({ meal, exclude_recipe_id }),
    }),
  byIngredients: (meal: string, ingredients: string[]) =>
    apiFetch<ByIngredientsResponse>("/api/recommend/by-ingredients", {
      method: "POST",
      body: JSON.stringify({ meal, ingredients }),
    }),

  // Credits (journey-UX Task 3) — drives the global remaining-calls indicator.
  // `remaining_today` / `daily_quota` are the tier-aware source of truth
  // (billing v2); `remaining_free_calls` / `daily_free_calls` are backcompat
  // aliases whose values are also tier-aware.
  getRemaining: () =>
    apiFetch<{
      remaining_today: number;
      remaining_free_calls: number;
      daily_quota: number;
      daily_free_calls: number;
    }>("/api/credits/remaining"),

  // Feedback
  feedback: (data: {
    recipe_id: number;
    status: string;
    rating?: string;
    note?: string;
  }) =>
    apiFetch<{
      feedback_id: number;
      tried_new: string[];
      preferences_updated: boolean;
    }>("/api/feedback", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  // Membership (billing v2) — status reads tier-aware quota; pay is mock self-service.
  getMembershipStatus: () =>
    apiFetch<MembershipStatusResponse>("/api/membership/status"),
  createMembershipOrder: (plan_id: string) =>
    apiFetch<{
      order_no: string;
      plan_id: string;
      amount_fen: number;
      provider: string;
    }>("/api/membership/orders", {
      method: "POST",
      body: JSON.stringify({ plan_id }),
    }),
  payOrder: (order_no: string) =>
    apiFetch<PayResponse>(`/api/membership/orders/${order_no}/pay`, {
      method: "POST",
    }),
  listMembershipOrders: () => apiFetch<Order[]>("/api/membership/orders"),
};
