import type {
  Allergens,
  Baby,
  ByIngredientsResponse,
  Preferences,
  RecommendResponse,
  User,
} from "./types";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

/**
 * Error thrown when the backend returns a non-OK response.
 * `status` is the HTTP status code; `message` is a human-readable summary
 * (the raw response body text, or a fallback).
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
      detail || res.statusText || `Request failed: ${res.status}`,
    );
  }

  return (await res.json()) as T;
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

  // Recommend
  getToday: () => apiFetch<RecommendResponse>("/api/recommend/today"),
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
};
