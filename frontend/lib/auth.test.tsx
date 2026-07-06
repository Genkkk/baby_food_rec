import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";

/**
 * Behavioral tests for AuthProvider + useAuth. All real network/router work is
 * stubbed: `next/navigation.useRouter` returns a mock router so we can assert
 * the logout redirect, and there is no fetch in scope. localStorage is the
 * in-memory polyfill from vitest.setup.ts.
 *
 * JWTs are synthesized with Node's base64url (encode); AuthProvider decodes
 * them with atob (jsdom) after base64url→base64 normalization — so the round
 * trip exercises the real decode path.
 */
const USER = { id: 7, phone: "13800000000", nickname: "Mia" };
const futureExp = Math.floor(Date.now() / 1000) + 3600;
const pastExp = Math.floor(Date.now() / 1000) - 3600;

function jwt(exp: number): string {
  const enc = (obj: unknown) =>
    Buffer.from(JSON.stringify(obj)).toString("base64url");
  return `${enc({ alg: "HS256", typ: "JWT" })}.${enc({ exp, sub: String(USER.id) })}.sig`;
}

const VALID_TOKEN = jwt(futureExp);
const EXPIRED_TOKEN = jwt(pastExp);

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn() }),
}));

import { AuthProvider, useAuth } from "./auth";

function Consumer() {
  const auth = useAuth();
  return (
    <div>
      <span data-testid="token">{auth.token ?? "null"}</span>
      <span data-testid="user">{auth.user ? String(auth.user.id) : "null"}</span>
      <span data-testid="loading">{String(auth.isLoading)}</span>
      <button type="button" onClick={() => auth.login(VALID_TOKEN, USER)}>
        login
      </button>
      <button type="button" onClick={() => auth.logout()}>
        logout
      </button>
    </div>
  );
}

function renderWithProvider(initial?: ReactNode) {
  return render(<AuthProvider>{initial ?? <Consumer />}</AuthProvider>);
}

describe("AuthProvider", () => {
  beforeEach(() => {
    push.mockClear();
    window.localStorage.clear();
  });

  afterEach(() => {
    // globals:false means RTL can't auto-register its cleanup hook, so we
    // unmount between tests to keep `data-testid` lookups from leaking.
    cleanup();
    vi.clearAllMocks();
  });

  it("starts logged out with no token in storage, then resolves loading", async () => {
    renderWithProvider();

    await waitFor(() =>
      expect(screen.getByTestId("loading")).toHaveTextContent("false"),
    );
    expect(screen.getByTestId("token")).toHaveTextContent("null");
    expect(screen.getByTestId("user")).toHaveTextContent("null");
  });

  it("restores token and user when a valid token is cached in localStorage", async () => {
    window.localStorage.setItem("token", VALID_TOKEN);
    window.localStorage.setItem("auth_user", JSON.stringify(USER));

    renderWithProvider();

    await waitFor(() =>
      expect(screen.getByTestId("loading")).toHaveTextContent("false"),
    );
    expect(screen.getByTestId("token")).toHaveTextContent(VALID_TOKEN);
    expect(screen.getByTestId("user")).toHaveTextContent(String(USER.id));
  });

  it("clears an expired token on init and leaves the user logged out", async () => {
    window.localStorage.setItem("token", EXPIRED_TOKEN);
    window.localStorage.setItem("auth_user", JSON.stringify(USER));

    renderWithProvider();

    await waitFor(() =>
      expect(screen.getByTestId("loading")).toHaveTextContent("false"),
    );
    expect(screen.getByTestId("token")).toHaveTextContent("null");
    expect(screen.getByTestId("user")).toHaveTextContent("null");
    expect(window.localStorage.getItem("token")).toBeNull();
    expect(window.localStorage.getItem("auth_user")).toBeNull();
  });

  it("login() persists token + user and updates exposed state", async () => {
    renderWithProvider();
    await waitFor(() =>
      expect(screen.getByTestId("loading")).toHaveTextContent("false"),
    );

    fireEvent.click(screen.getByText("login"));

    expect(screen.getByTestId("token")).toHaveTextContent(VALID_TOKEN);
    expect(screen.getByTestId("user")).toHaveTextContent(String(USER.id));
    expect(window.localStorage.getItem("token")).toBe(VALID_TOKEN);
    expect(window.localStorage.getItem("auth_user")).toBe(JSON.stringify(USER));
  });

  it("logout() clears state + storage and redirects to /login", async () => {
    renderWithProvider();
    await waitFor(() =>
      expect(screen.getByTestId("loading")).toHaveTextContent("false"),
    );
    fireEvent.click(screen.getByText("login"));
    expect(screen.getByTestId("token")).toHaveTextContent(VALID_TOKEN);

    fireEvent.click(screen.getByText("logout"));

    await waitFor(() =>
      expect(screen.getByTestId("token")).toHaveTextContent("null"),
    );
    expect(screen.getByTestId("user")).toHaveTextContent("null");
    expect(window.localStorage.getItem("token")).toBeNull();
    expect(window.localStorage.getItem("auth_user")).toBeNull();
    expect(push).toHaveBeenCalledWith("/login");
  });

  it("throws when useAuth is used outside an AuthProvider", () => {
    function Orphan() {
      useAuth();
      return null;
    }
    // React logs the boundary error to console.error; this throw is expected.
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Orphan />)).toThrow(/AuthProvider/i);
    spy.mockRestore();
  });
});
