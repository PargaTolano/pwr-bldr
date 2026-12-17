import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// Node 26 exposes an experimental localStorage that hides jsdom's, and it is unusable without a
// file path. Use an in-memory store for the tests instead.
if (typeof globalThis.localStorage?.getItem !== "function") {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, String(value)),
      removeItem: (key: string) => void store.delete(key),
      clear: () => store.clear(),
      key: (index: number) => [...store.keys()][index] ?? null,
      get length() {
        return store.size;
      },
    },
  });
}

// The suite runs many files in parallel, and the default 1 s wait for async queries is too short under that load.
configure({ asyncUtilTimeout: 4000 });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  // Display choices live in localStorage (004 FR-027). Clear the store and tell the in-memory cache to re-read it.
  window.localStorage.clear();
  window.dispatchEvent(new StorageEvent("storage", { key: "pwr-bldr:display:reset" }));
});

// jsdom has no ResizeObserver; Radix's checkbox measures itself with one.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
