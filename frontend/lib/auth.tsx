"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import type { User } from "./types";

/**
 * Auth layer for the baby-food-rec app.
 *
 * `AuthProvider` mirrors the JWT in `localStorage` (key: `"token"`, the same
 * key `apiFetch` reads for the `Authorization` header) and the cached profile
 * (key: `"auth_user"`, a JSON-encoded {@link User}). On mount it validates the
 * token's `exp` claim (manual base64url decode — no signature verification; the
 * backend verifies, the client only decides whether to show the login screen),
 * discards it if expired, and exposes an `isLoading` flag so auth guards can
 * avoid a logged-out flicker on first paint.
 *
 * `logout()` also routes to `/login` via `next/navigation`'s `useRouter`.
 */
export interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
}

const TOKEN_KEY = "token";
const USER_KEY = "auth_user";

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Resolve any cached session exactly once on mount. Done in an effect (rather
  // than a useState initializer) so SSR and the first client paint agree on the
  // logged-out/loading state and we avoid a hydration mismatch.
  useEffect(() => {
    if (typeof window === "undefined") {
      setIsLoading(false);
      return;
    }

    const storedToken = window.localStorage.getItem(TOKEN_KEY);
    if (!storedToken) {
      setIsLoading(false);
      return;
    }

    if (!isTokenValid(storedToken)) {
      window.localStorage.removeItem(TOKEN_KEY);
      window.localStorage.removeItem(USER_KEY);
      setIsLoading(false);
      return;
    }

    const storedUser = readStoredUser();
    setToken(storedToken);
    setUser(storedUser);
    setIsLoading(false);
  }, []);

  const login = useCallback((nextToken: string, nextUser: User) => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(TOKEN_KEY, nextToken);
      window.localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    }
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(TOKEN_KEY);
      window.localStorage.removeItem(USER_KEY);
    }
    setToken(null);
    setUser(null);
    router.push("/login");
  }, [router]);

  const value = useMemo<AuthState>(
    () => ({ user, token, isLoading, login, logout }),
    [user, token, isLoading, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an <AuthProvider>");
  }
  return ctx;
}

/** Returns true when `token` is a JWT whose `exp` is still in the future. */
function isTokenValid(token: string): boolean {
  const exp = readJwtExp(token);
  if (exp === null) return false;
  // 30s clock skew tolerance so a token that is about to expire is treated as
  // expired early and refreshed via the login flow.
  return exp * 1000 > Date.now() + 30_000;
}

/**
 * Decodes the `exp` (seconds since epoch) claim from a JWT without verifying
 * its signature. Returns `null` for a malformed token or a missing/invalid
 * `exp`. Uses `atob` after normalizing base64url → base64, so it runs in any
 * browser-like environment (jsdom included).
 */
function readJwtExp(token: string): number | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    let payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    while (payload.length % 4 !== 0) payload += "=";
    const claims = JSON.parse(atob(payload)) as { exp?: unknown };
    return typeof claims.exp === "number" ? claims.exp : null;
  } catch {
    return null;
  }
}

function readStoredUser(): User | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as User;
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      typeof parsed.id === "number" &&
      typeof parsed.phone === "string"
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}
