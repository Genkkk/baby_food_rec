/**
 * Test-only in-memory Storage.
 *
 * This checkout's jsdom delegates window.localStorage to Node's, which
 * needs --localstorage-file and is a write-hostile proxy without it — every
 * suite that seeds app state installs this stub instead (see the
 * "localstorage-file" warning on any test run).
 */

export function installStorageStub(): void {
  const map = new Map<string, string>();
  const stub: Storage = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    },
    clear: () => {
      map.clear();
    },
    key: (i) => [...map.keys()][i] ?? null,
    get length() {
      return map.size;
    },
  };
  Object.defineProperty(window, "localStorage", { configurable: true, value: stub });
}
