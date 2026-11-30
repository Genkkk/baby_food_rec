import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeAll } from "vitest";

// vitest runs without globals, so RTL auto-cleanup never registers — do it
// here, and start every test with a clean localStorage.
afterEach(() => {
  cleanup();
  if (typeof window !== "undefined" && typeof window.localStorage.clear === "function") {
    window.localStorage.clear();
  }
});

// Node 25 ships an experimental method-less `localStorage` global that
// shadows jsdom's Storage and throws on .clear/.setItem. Install a plain
// in-memory Storage so component tests exercise app-state persistence.
beforeAll(() => {
  if (typeof window !== "undefined" && typeof window.localStorage.setItem !== "function") {
    const store = new Map<string, string>();
    const shim: Storage = {
      get length() {
        return store.size;
      },
      clear: () => store.clear(),
      getItem: (k) => (store.has(k) ? (store.get(k) as string) : null),
      key: (i) => Array.from(store.keys())[i] ?? null,
      removeItem: (k) => void store.delete(k),
      setItem: (k, v) => void store.set(k, String(v)),
    };
    Object.defineProperty(window, "localStorage", { value: shim, configurable: true, writable: true });
  }
});

// jsdom has no matchMedia; ds/Sheet and Motion read it.
if (typeof window !== "undefined" && typeof window.matchMedia !== "function") {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}
