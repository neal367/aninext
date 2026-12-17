import { beforeAll, describe, expect, test } from "bun:test";

import { installDom } from "./dom";

let rtl: typeof import("@testing-library/react/pure");
let usePrefersReducedMotion: typeof import("@/features/anime/hooks/use-reduced-motion").usePrefersReducedMotion;

beforeAll(async () => {
  installDom();
  rtl = await import("@testing-library/react/pure");
  ({ usePrefersReducedMotion } = await import("@/features/anime/hooks/use-reduced-motion"));
});

describe("usePrefersReducedMotion", () => {
  test("subscribes to one cached MediaQueryList and reacts to changes", () => {
    let matches = false;
    let calls = 0;
    const listeners = new Set<() => void>();
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => {
      calls += 1;
      return {
        get matches() {
          return matches;
        },
        media: query,
        onchange: null,
        addEventListener: (_type: string, listener: () => void) => {
          listeners.add(listener);
        },
        removeEventListener: (_type: string, listener: () => void) => {
          listeners.delete(listener);
        },
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      } as unknown as MediaQueryList;
    }) as typeof window.matchMedia;

    try {
      const { result, rerender, unmount } = rtl.renderHook(() => usePrefersReducedMotion());
      expect(result.current).toBe(false);
      expect(calls).toBe(1);
      expect(listeners.size).toBe(1);

      rtl.act(() => {
        rerender();
      });
      expect(calls).toBe(1);

      rtl.act(() => {
        matches = true;
        for (const listener of listeners) listener();
      });
      expect(result.current).toBe(true);
      expect(calls).toBe(1);

      unmount();
      expect(listeners.size).toBe(0);
    } finally {
      window.matchMedia = original;
    }
  });
});
