/**
 * Vitest global setup.
 *
 * jsdom 29 wires `window.localStorage` to Node's internal `node:webstorage`,
 * which (under Vitest's worker) is launched without a valid `--localstorage-file`
 * path — every read of `window.localStorage` then emits a Node warning, and the
 * Storage methods (`getItem`/`setItem`/`clear`) are absent. To get a clean test
 * run we overwrite `window.localStorage` (and `sessionStorage`) with a small
 * spec-compliant polyfill before any test imports touch it.
 *
 * Task 3 (AuthProvider) and Task 4 also rely on this.
 */
function makeStorage(): Storage {
  let store: Record<string, string> = {};
  return {
    get length() {
      return Object.keys(store).length;
    },
    key(index: number): string | null {
      const k = Object.keys(store)[index];
      return k === undefined ? null : k;
    },
    getItem(key: string): string | null {
      return Object.prototype.hasOwnProperty.call(store, key)
        ? store[key]
        : null;
    },
    setItem(key: string, value: string): void {
      store[key] = String(value);
    },
    removeItem(key: string): void {
      delete store[key];
    },
    clear(): void {
      store = {};
    },
  };
}

if (typeof window !== "undefined") {
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: makeStorage(),
  });
  Object.defineProperty(window, "sessionStorage", {
    configurable: true,
    value: makeStorage(),
  });
}

// jest-dom adds DOM-specific matchers (toBeInTheDocument, toHaveValue, ...) used
// by the AuthProvider component tests. Imported after the storage polyfill above.
import "@testing-library/jest-dom/vitest";
