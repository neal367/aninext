import { afterEach, describe, expect, test } from "bun:test";

import {
  clearPendingSearchIfCommitted,
  currentSearch,
  forgetSearch,
  rememberSearch,
} from "@/features/anime/lib/pending-search";

afterEach(() => {
  rememberSearch("");
  clearPendingSearchIfCommitted(new URLSearchParams(""));
});

describe("pending search", () => {
  test("returns the remembered query before the URL commits", () => {
    rememberSearch("genre=Action");
    expect(currentSearch()).toBe("genre=Action");
  });

  test("does not clear on an older committed URL", () => {
    rememberSearch("genre=Action");
    rememberSearch("genre=Action&format=TV");

    clearPendingSearchIfCommitted(new URLSearchParams("genre=Action"));
    expect(currentSearch()).toBe("genre=Action&format=TV");

    clearPendingSearchIfCommitted(new URLSearchParams("genre=Action&format=TV"));
    expect(currentSearch()).toBe("");
  });

  test("clears a stale pending query when another navigation commits", () => {
    rememberSearch("genre=Action");
    clearPendingSearchIfCommitted(new URLSearchParams("studio=123"));
    expect(currentSearch()).toBe("");
  });

  test("recovers when a pending clear is superseded by another URL", () => {
    rememberSearch("");
    clearPendingSearchIfCommitted(new URLSearchParams("genre=Action"));
    expect(currentSearch()).toBe("");
  });

  test("forgets a pending query when the route changes", () => {
    rememberSearch("genre=Action");
    forgetSearch();
    expect(currentSearch()).toBe("");
  });

  test("falls back to empty when there is no pending value or window", () => {
    expect(currentSearch()).toBe("");
  });

  test("does not carry a pending query across a pathname change", () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, "window");
    const location = { pathname: "/anime/trending", search: "?genre=Action" };
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { location },
    });
    try {
      rememberSearch("genre=Action&format=TV");
      location.pathname = "/anime/popular";
      location.search = "?genre=Action";

      expect(currentSearch()).toBe("?genre=Action");
      expect(currentSearch()).toBe("?genre=Action");
    } finally {
      if (descriptor) Object.defineProperty(globalThis, "window", descriptor);
      else delete (globalThis as { window?: unknown }).window;
    }
  });
});
