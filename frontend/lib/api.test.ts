import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, api, apiFetch, API_BASE } from "./api";

/**
 * Focused unit tests for the apiFetch wrapper. The `api` object is just a
 * thin pass-through to apiFetch, so these tests cover the real behavior:
 * JWT injection, SSR safety, error mapping, and JSON parsing. The backend
 * itself is never hit — `fetch` is mocked.
 *
 * Note on the SSR test: jsdom defines `window`, so we simulate SSR by directly
 * removing `globalThis.window` for that single test and restoring it in a
 * `finally` block.
 */

const GOOD_BODY = { ok: true, value: 42 };

function okResponse(body: unknown, init?: ResponseInit): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function headersOf(call: unknown): Headers {
  // The second positional arg of fetch() is the RequestInit; its `headers`
  // is always a Headers instance after apiFetch constructs it.
  return new Headers((call as [string, RequestInit] | undefined)?.[1]?.headers);
}

describe("apiFetch", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("injects Authorization: Bearer <token> when a token is in localStorage", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(okResponse(GOOD_BODY));
    window.localStorage.setItem("token", "abc.def.ghi");

    const result = await apiFetch<typeof GOOD_BODY>("/api/baby");

    expect(result).toEqual(GOOD_BODY);
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API_BASE}/api/baby`);
    expect(new Headers(init?.headers).get("Authorization")).toBe(
      "Bearer abc.def.ghi",
    );
  });

  it("omits Authorization header entirely when no token is stored", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(okResponse(GOOD_BODY));

    await apiFetch("/api/baby");

    expect(headersOf(fetchMock.mock.calls[0]).get("Authorization")).toBeNull();
  });

  it("sets Content-Type: application/json on requests with a body", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(okResponse(GOOD_BODY));

    await apiFetch("/auth/sms/login", {
      method: "POST",
      body: JSON.stringify({ phone: "+1", code: "0000" }),
    });

    expect(
      headersOf(fetchMock.mock.calls[0]).get("Content-Type"),
    ).toBe("application/json");
  });

  it("prefixes the configured API_BASE to every request path", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(okResponse(GOOD_BODY));

    await apiFetch("/api/recommend/today");

    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE}/api/recommend/today`);
  });

  it("throws ApiError with the parsed FastAPI detail as the message", async () => {
    // FastAPI envelopes errors as {"detail": "..."}. apiFetch should parse
    // that and surface the clean message — not the raw JSON string — so UI
    // callers can show it directly.
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ detail: "验证码错误" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    );

    let caught: unknown;
    try {
      await apiFetch("/auth/sms/login");
    } catch (e) {
      caught = e;
    }

    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(401);
    expect((caught as ApiError).message).toBe("验证码错误");
  });

  it("falls back to the raw body text when detail envelope is absent", async () => {
    // Non-FastAPI bodies (e.g. a plain text gateway error) should still land
    // in the message verbatim instead of "[object Object]" or statusText.
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("Bad Gateway", {
        status: 502,
        headers: { "Content-Type": "text/plain" },
      }),
    );

    let caught: unknown;
    try {
      await apiFetch("/auth/sms/login");
    } catch (e) {
      caught = e;
    }

    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(502);
    expect((caught as ApiError).message).toBe("Bad Gateway");
  });

  it("uses statusText when the body is empty", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("", { status: 500, statusText: "Internal Server Error" }),
    );

    let caught: unknown;
    try {
      await apiFetch("/auth/sms/login");
    } catch (e) {
      caught = e;
    }

    expect((caught as ApiError).message).toBe("Internal Server Error");
  });

  it("parses and returns the JSON body on a 2xx response", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      okResponse({ id: 1, name: "Mia", birth_date: "2025-01-01" }),
    );

    const baby = await apiFetch<{
      id: number;
      name: string;
      birth_date: string;
    }>("/api/baby");

    expect(baby).toEqual({ id: 1, name: "Mia", birth_date: "2025-01-01" });
  });

  it("does not crash and omits Authorization when window is undefined (SSR)", async () => {
    // Simulate SSR by temporarily removing the global `window`.
    const originalWindow = globalThis.window;
    // @ts-expect-error — intentionally undefined to simulate SSR
    delete globalThis.window;

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(okResponse(GOOD_BODY));

    try {
      const result = await apiFetch("/api/baby");
      expect(result).toEqual(GOOD_BODY);
      expect(
        headersOf(fetchMock.mock.calls[0]).get("Authorization"),
      ).toBeNull();
    } finally {
      globalThis.window = originalWindow;
    }
  });
});

/**
 * Membership API surface (billing v2). The four methods under test are thin
 * pass-throughs to `apiFetch`, so these tests only assert that the right path,
 * HTTP method, and (where relevant) JSON body are produced. `fetch` is mocked
 * via the same `vi.spyOn(globalThis, "fetch")` idiom used above.
 */
describe("api membership", () => {
  let fetchMock: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(okResponse({ ok: true }));
  });

  it("getMembershipStatus GETs /api/membership/status", async () => {
    await api.getMembershipStatus();

    const [url, init] = fetchMock.mock.lastCall!;
    expect(String(url)).toContain("/api/membership/status");
    // apiFetch follows the fetch default (method undefined = GET) for reads,
    // matching the existing `getBaby` / `getToday` style — so we assert that
    // no write method is set rather than an explicit "GET".
    expect(init?.method ?? "GET").toBe("GET");
    expect(init?.body).toBeUndefined();
  });

  it("createMembershipOrder POSTs plan_id", async () => {
    await api.createMembershipOrder("monthly");

    const [url, init] = fetchMock.mock.lastCall!;
    expect(String(url)).toContain("/api/membership/orders");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(init?.body as string)).toEqual({ plan_id: "monthly" });
  });

  it("payOrder POSTs the pay path", async () => {
    await api.payOrder("BFR123");

    const [url, init] = fetchMock.mock.lastCall!;
    expect(String(url)).toContain("/api/membership/orders/BFR123/pay");
    expect(init?.method).toBe("POST");
  });

  it("listMembershipOrders GETs /api/membership/orders", async () => {
    await api.listMembershipOrders();

    const [url, init] = fetchMock.mock.lastCall!;
    expect(String(url)).toContain("/api/membership/orders");
    expect(init?.method ?? "GET").toBe("GET");
    expect(init?.body).toBeUndefined();
  });
});
