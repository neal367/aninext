import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";

import { installDom } from "./dom";

let replaceCalls: Array<{ href: string; options: unknown }> = [];
const router = {
  replace: (href: string, options?: unknown) => {
    replaceCalls.push({ href, options });
  },
  push: () => {},
  refresh: () => {},
};
let pathname = "/anime/trending";
let params = new URLSearchParams();

void mock.module("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => pathname,
  useSearchParams: () => params,
}));

let rtl: typeof import("@testing-library/react/pure");
let useFilterActions: typeof import("@/features/anime/hooks/use-filter-actions").useFilterActions;
let pending: typeof import("@/features/anime/lib/pending-search");

beforeAll(async () => {
  installDom();
  rtl = await import("@testing-library/react/pure");
  ({ useFilterActions } = await import("@/features/anime/hooks/use-filter-actions"));
  pending = await import("@/features/anime/lib/pending-search");
});

beforeEach(() => {
  replaceCalls = [];
  pathname = "/anime/trending";
  params = new URLSearchParams();
  pending.forgetSearch();
  window.history.replaceState(null, "", "/anime/trending");
});

afterEach(() => {
  rtl.cleanup();
  pending.forgetSearch();
});

afterAll(() => {
  mock.restore();
});

describe("useFilterActions", () => {
  test("merges rapid edits onto the pending URL and clears once it commits", () => {
    const { result, rerender, unmount } = rtl.renderHook(
      (_props: Record<string, never>) => useFilterActions(),
      { initialProps: {} },
    );

    rtl.act(() => {
      result.current.updateFilter("genre", "Action");
    });
    rtl.act(() => {
      result.current.updateFilter("format", "TV");
    });

    expect(replaceCalls).toEqual([
      { href: "?genre=action", options: { scroll: false } },
      { href: "?genre=action&format=tv", options: { scroll: false } },
    ]);
    expect(pending.currentSearch()).toBe("genre=action&format=tv");

    params = new URLSearchParams("genre=action&format=tv");
    rtl.act(() => {
      rerender({});
    });
    expect(pending.currentSearch()).toBe("");

    window.history.replaceState(null, "", "/anime/trending?genre=action&format=tv");
    rtl.act(() => {
      result.current.removeFilter("format", "TV");
    });
    expect(replaceCalls.at(-1)?.href).toBe("?genre=action");

    rtl.act(() => {
      result.current.clearAll();
    });
    expect(replaceCalls.at(-1)?.href).toBe("?");
    unmount();
  });

  test("a newly mounted control does not clear an in-flight pending query", () => {
    const first = rtl.renderHook((_props: Record<string, never>) => useFilterActions(), {
      initialProps: {},
    });

    rtl.act(() => {
      pending.rememberSearch("search=luffy");
    });
    const second = rtl.renderHook((_props: Record<string, never>) => useFilterActions(), {
      initialProps: {},
    });
    expect(pending.currentSearch()).toBe("search=luffy");

    second.unmount();
    first.unmount();
  });

  test("forgets pending query state on a full route change", () => {
    const { rerender, unmount } = rtl.renderHook(
      (_props: Record<string, never>) => useFilterActions(),
      { initialProps: {} },
    );

    pending.rememberSearch("genre=Action");
    pathname = "/anime/popular";
    rtl.act(() => {
      rerender({});
    });
    expect(pending.currentSearch()).toBe("");
    unmount();
  });
});
