import { afterEach, beforeAll, describe, expect, jest, test } from "bun:test";
import { renderToString } from "react-dom/server";

import { useAsyncSearch } from "@/features/anime/hooks/use-async-search";
import { useDebouncedCallback } from "@/features/anime/hooks/use-debounced-callback";
import { useInfiniteScroll } from "@/features/anime/hooks/use-infinite-scroll";
import { useNow, useNowSelector } from "@/features/anime/hooks/use-now";
import { useSearchInput } from "@/features/anime/hooks/use-search-input";

import { installDom } from "./dom";

let rtl: typeof import("@testing-library/react/pure");

beforeAll(async () => {
  installDom();
  rtl = await import("@testing-library/react/pure");
});

afterEach(() => {
  jest.useRealTimers();
  rtl.cleanup();
});

function Clock({ initialNow }: { initialNow: number }) {
  const now = useNow(initialNow);
  return <output>{Math.floor(now)}</output>;
}

describe("useNow", () => {
  test("uses initialNow for the server snapshot so hydration is deterministic", () => {
    expect(renderToString(<Clock initialNow={1_234_000} />)).toContain("1234000");
  });

  test("ticks the shared browser clock on the 30s interval", async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const { result, unmount } = rtl.renderHook(() => useNow(1));
    const start = result.current;
    expect(start).toBeGreaterThan(1_000_000_000);

    await rtl.act(async () => {
      jest.advanceTimersByTime(30_000);
    });

    expect(result.current).toBeCloseTo(start + 30, 0);
    unmount();
  });

  test("a late subscriber refreshes an existing shared-clock consumer immediately", () => {
    jest.useFakeTimers();
    const start = new Date("2026-01-01T00:00:00Z").getTime();
    jest.setSystemTime(start);
    const first = rtl.render(<Clock initialNow={0} />);
    const startSeconds = String(Math.floor(start / 1000));
    expect(first.container.textContent).toBe(startSeconds);

    rtl.act(() => {
      jest.advanceTimersByTime(20_000);
    });
    expect(first.container.textContent).toBe(startSeconds);

    const late = rtl.render(<Clock initialNow={0} />);
    const lateSeconds = String(Math.floor(start / 1000) + 20);
    expect(late.container.textContent).toBe(lateSeconds);
    expect(first.container.textContent).toBe(lateSeconds);
    first.unmount();
    late.unmount();
  });

  test("useNowSelector re-renders only when the selected value changes", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    let renders = 0;

    function MinuteProbe() {
      renders += 1;
      const minute = useNowSelector((now) => Math.floor(now / 60), 0);
      return <output>{minute}</output>;
    }

    const view = rtl.render(<MinuteProbe />);
    const firstText = view.container.textContent;
    expect(renders).toBe(1);

    // 30s updates the shared clock but not the selected minute bucket.
    rtl.act(() => {
      jest.advanceTimersByTime(30_000);
    });
    expect(renders).toBe(1);
    expect(view.container.textContent).toBe(firstText);

    rtl.act(() => {
      jest.advanceTimersByTime(30_000);
    });
    expect(renders).toBe(2);
    expect(view.container.textContent).not.toBe(firstText);
    view.unmount();
  });
});

describe("useDebouncedCallback", () => {
  test("debounces, uses the latest callback, and supports flush/cancel", async () => {
    jest.useFakeTimers();
    const calls: string[] = [];
    const { result, rerender, unmount } = rtl.renderHook(
      ({ label }: { label: string }) =>
        useDebouncedCallback((value: string) => {
          calls.push(`${label}:${value}`);
        }, 300),
      { initialProps: { label: "first" } },
    );

    rtl.act(() => {
      result.current.run("a");
      result.current.run("b");
    });
    rtl.act(() => {
      jest.advanceTimersByTime(299);
    });
    expect(calls).toEqual([]);
    rtl.act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(calls).toEqual(["first:b"]);

    rerender({ label: "second" });
    rtl.act(() => {
      result.current.run("c");
    });
    rtl.act(() => {
      jest.advanceTimersByTime(300);
    });
    expect(calls).toEqual(["first:b", "second:c"]);

    rtl.act(() => {
      result.current.run("d");
      result.current.flush();
    });
    expect(calls).toEqual(["first:b", "second:c", "second:d"]);

    rtl.act(() => {
      result.current.run("e");
      result.current.cancel();
      jest.advanceTimersByTime(1_000);
    });
    expect(calls).toEqual(["first:b", "second:c", "second:d"]);

    rtl.act(() => {
      result.current.run("f");
    });
    unmount();
    rtl.act(() => {
      jest.advanceTimersByTime(1_000);
    });
    expect(calls).toEqual(["first:b", "second:c", "second:d"]);
  });
});

describe("useInfiniteScroll", () => {
  test("advances the page cursor, exposes errors, and retries the failed page", async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const loadPage = jest
      .fn<(page: number) => Promise<{ hasMore: boolean }>>()
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce({ hasMore: false });

    const { result, unmount } = rtl.renderHook(() => useInfiniteScroll(loadPage));
    await rtl.act(async () => {
      result.current.loadMore();
      await Promise.resolve();
    });

    expect(loadPage).toHaveBeenCalledTimes(1);
    expect(loadPage).toHaveBeenCalledWith(2);
    expect(result.current.error).toBeInstanceOf(Error);
    expect(result.current.hasMore).toBe(true);

    rtl.act(() => {
      result.current.retry();
    });
    await rtl.act(async () => {
      jest.advanceTimersByTime(800);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(loadPage).toHaveBeenCalledTimes(2);
    expect(loadPage).toHaveBeenLastCalledWith(2);
    expect(result.current.error).toBeNull();
    expect(result.current.hasMore).toBe(false);
    unmount();
  });

  test("stops at maxItems before loading a page past the cap", () => {
    jest.useFakeTimers();
    const loadPage = jest.fn(async (_page: number) => ({ hasMore: true }));
    const { result } = rtl.renderHook(() =>
      useInfiniteScroll(loadPage, { maxItems: 25, itemsPerPage: 25 }),
    );

    rtl.act(() => {
      result.current.loadMore();
    });

    expect(loadPage).not.toHaveBeenCalled();
    expect(result.current.hasMore).toBe(false);
  });

  test("ignores repeated triggers while a page request is still in flight", async () => {
    jest.useFakeTimers();
    let resolvePage = (_result: { hasMore: boolean }) => {};
    const loadPage = jest.fn(
      (_page: number) =>
        new Promise<{ hasMore: boolean }>((resolve) => {
          resolvePage = resolve;
        }),
    );
    const { result, unmount } = rtl.renderHook(() => useInfiniteScroll(loadPage));

    rtl.act(() => {
      result.current.loadMore();
      result.current.loadMore();
      result.current.retry();
    });
    expect(loadPage).toHaveBeenCalledTimes(1);

    await rtl.act(async () => {
      resolvePage({ hasMore: false });
      await Promise.resolve();
    });

    expect(result.current.hasMore).toBe(false);
    expect(result.current.error).toBeNull();
    unmount();
  });
});

describe("useSearchInput", () => {
  test("debounces trimmed commits and syncs back to the committed URL", () => {
    jest.useFakeTimers();
    const commit = jest.fn();
    const { result, rerender, unmount } = rtl.renderHook(
      ({ committed }: { committed: string }) => useSearchInput({ committed, commit, delay: 300 }),
      { initialProps: { committed: "" } },
    );

    rtl.act(() => {
      result.current.onChange("  luff");
    });
    rtl.act(() => {
      jest.advanceTimersByTime(299);
    });
    expect(commit).not.toHaveBeenCalled();
    rtl.act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(commit).toHaveBeenCalledWith("luff");

    rerender({ committed: "luff" });
    expect(result.current.value).toBe("luff");
    unmount();
  });

  test("keeps typed text while focused when an older commit lands", () => {
    jest.useFakeTimers();
    const commit = jest.fn();
    const { result, rerender, unmount } = rtl.renderHook(
      ({ committed }: { committed: string }) => useSearchInput({ committed, commit, delay: 300 }),
      { initialProps: { committed: "" } },
    );

    rtl.act(() => {
      result.current.onFocus();
      result.current.onChange("luffy");
    });
    rtl.act(() => {
      jest.advanceTimersByTime(300);
    });
    expect(commit).toHaveBeenLastCalledWith("luffy");

    rtl.act(() => {
      result.current.onChange("luffy gear");
    });
    rtl.act(() => {
      jest.advanceTimersByTime(300);
    });
    expect(commit).toHaveBeenLastCalledWith("luffy gear");

    rerender({ committed: "luffy" });
    expect(result.current.value).toBe("luffy gear");
    rerender({ committed: "luffy gear" });
    expect(result.current.value).toBe("luffy gear");
    unmount();
  });

  test("normalizes trailing whitespace on blur", () => {
    jest.useFakeTimers();
    const commit = jest.fn();
    const { result, unmount } = rtl.renderHook(
      ({ committed }: { committed: string }) => useSearchInput({ committed, commit, delay: 300 }),
      { initialProps: { committed: "luffy" } },
    );

    rtl.act(() => {
      result.current.onFocus();
      result.current.onChange("luffy ");
    });
    rtl.act(() => {
      jest.advanceTimersByTime(300);
    });
    expect(commit).not.toHaveBeenCalled();

    rtl.act(() => {
      result.current.onBlur();
    });
    expect(result.current.value).toBe("luffy");
    expect(commit).not.toHaveBeenCalled();
    unmount();
  });

  test("cancels a pending debounce when the committed URL changes externally", () => {
    jest.useFakeTimers();
    const commit = jest.fn();
    const { result, rerender, unmount } = rtl.renderHook(
      ({ committed }: { committed: string }) => useSearchInput({ committed, commit, delay: 300 }),
      { initialProps: { committed: "" } },
    );

    rtl.act(() => {
      result.current.onFocus();
      result.current.onChange("luffy");
    });
    rtl.act(() => {
      rerender({ committed: "zoro" });
    });
    expect(result.current.value).toBe("zoro");

    rtl.act(() => {
      jest.advanceTimersByTime(1_000);
    });
    expect(commit).not.toHaveBeenCalled();
    unmount();
  });

  test("submits immediately, clears immediately, and flushes on blur", () => {
    jest.useFakeTimers();
    const commit = jest.fn();
    const { result, rerender, unmount } = rtl.renderHook(
      ({ committed }: { committed: string }) => useSearchInput({ committed, commit, delay: 400 }),
      { initialProps: { committed: "" } },
    );

    rtl.act(() => {
      result.current.onChange("  onepiece ");
    });
    rtl.act(() => {
      result.current.onSubmit();
    });
    expect(commit).toHaveBeenLastCalledWith("onepiece");
    rtl.act(() => {
      jest.advanceTimersByTime(1_000);
    });
    expect(commit).toHaveBeenCalledTimes(1);
    rerender({ committed: "onepiece" });

    rtl.act(() => {
      result.current.onChange("bleach");
      result.current.onBlur();
    });
    expect(commit).toHaveBeenLastCalledWith("bleach");
    rerender({ committed: "bleach" });

    rtl.act(() => {
      result.current.onClear();
    });
    expect(result.current.value).toBe("");
    expect(commit).toHaveBeenLastCalledWith("");
    unmount();
    rtl.act(() => {
      jest.advanceTimersByTime(1_000);
    });
    expect(commit).toHaveBeenCalledTimes(3);
  });
});

describe("useAsyncSearch", () => {
  test("debounces, drops stale responses, and serves cached queries", async () => {
    jest.useFakeTimers();
    let resolveFirst = (_value: string) => {};
    let resolveSecond = (_value: string) => {};
    const search = jest.fn(
      (query: string) =>
        new Promise<string>((resolve) => {
          if (query === "lu") resolveFirst = resolve;
          else resolveSecond = resolve;
        }),
    );
    const { result, unmount } = rtl.renderHook(() =>
      useAsyncSearch({ search, delay: 300, minLength: 2, cacheSize: 2 }),
    );

    rtl.act(() => {
      result.current.setQuery("lu");
    });
    rtl.act(() => {
      jest.advanceTimersByTime(300);
    });
    expect(search).toHaveBeenCalledWith("lu");
    expect(result.current.status).toBe("loading");

    rtl.act(() => {
      result.current.setQuery("luffy");
    });
    rtl.act(() => {
      jest.advanceTimersByTime(300);
    });
    expect(search).toHaveBeenCalledWith("luffy");

    await rtl.act(async () => {
      resolveFirst("old");
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.status).toBe("loading");

    await rtl.act(async () => {
      resolveSecond("LUFFY");
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.status).toBe("ready");
    expect(result.current.result).toBe("LUFFY");

    rtl.act(() => {
      result.current.setQuery(" LUFFY ");
    });
    expect(result.current.status).toBe("ready");
    expect(result.current.result).toBe("LUFFY");
    expect(search).toHaveBeenCalledTimes(2);
    unmount();
  });

  test("scopes cached results to the active cache scope", async () => {
    jest.useFakeTimers();
    const search = jest.fn(async (query: string) => query);
    const { result, rerender, unmount } = rtl.renderHook(
      ({ scope }: { scope: string }) =>
        useAsyncSearch({
          search,
          delay: 300,
          minLength: 2,
          cacheSize: 5,
          cacheScope: scope,
        }),
      { initialProps: { scope: "trending" } },
    );

    rtl.act(() => {
      result.current.setQuery("lu");
    });
    await rtl.act(async () => {
      jest.advanceTimersByTime(300);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.result).toBe("lu");
    expect(search).toHaveBeenCalledTimes(1);

    rerender({ scope: "popular" });
    rtl.act(() => {
      result.current.setQuery("lu");
    });
    await rtl.act(async () => {
      jest.advanceTimersByTime(300);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(search).toHaveBeenCalledTimes(2);
    expect(result.current.result).toBe("lu");
    unmount();
  });

  test("ignores a resolved result superseded before its transition commits", async () => {
    jest.useFakeTimers();
    let resolveLu = (_value: string) => {};
    let resolveLuffy = (_value: string) => {};
    const search = jest.fn(
      (query: string) =>
        new Promise<string>((resolve) => {
          if (query === "lu") resolveLu = resolve;
          else resolveLuffy = resolve;
        }),
    );
    const { result, unmount } = rtl.renderHook(() =>
      useAsyncSearch({ search, delay: 300, minLength: 2 }),
    );

    rtl.act(() => {
      result.current.setQuery("lu");
    });
    rtl.act(() => {
      jest.advanceTimersByTime(300);
    });
    expect(search).toHaveBeenCalledWith("lu");

    await rtl.act(async () => {
      resolveLu("stale result");
      await Promise.resolve();
      await Promise.resolve();
      // The new query runs before the transition carrying the old result can
      // commit; the old transition must not overwrite this loading state.
      result.current.setQuery("luffy");
    });
    expect(result.current.query).toBe("luffy");
    expect(result.current.status).toBe("loading");
    expect(result.current.result).toBeNull();

    await rtl.act(async () => {
      jest.advanceTimersByTime(300);
      resolveLuffy("fresh result");
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.status).toBe("ready");
    expect(result.current.result).toBe("fresh result");
    unmount();
  });

  test("backs off after a failure and reset cancels pending work", async () => {
    jest.useFakeTimers();
    const search = jest.fn(async (query: string) => {
      if (query === "bad") throw new Error("upstream");
      return query;
    });
    const { result, unmount } = rtl.renderHook(() =>
      useAsyncSearch({ search, delay: 300, minLength: 2, cooldownMs: 10_000 }),
    );

    rtl.act(() => {
      result.current.setQuery("bad");
    });
    await rtl.act(async () => {
      jest.advanceTimersByTime(300);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.status).toBe("error");
    expect(search).toHaveBeenCalledTimes(1);

    rtl.act(() => {
      result.current.setQuery("other");
    });
    expect(result.current.status).toBe("error");
    expect(search).toHaveBeenCalledTimes(1);

    rtl.act(() => {
      jest.advanceTimersByTime(10_000);
      result.current.setQuery("cancelled");
      result.current.reset();
    });
    expect(result.current.query).toBe("");
    expect(result.current.status).toBe("idle");
    rtl.act(() => {
      jest.advanceTimersByTime(300);
    });
    expect(search).toHaveBeenCalledTimes(1);
    unmount();
  });
});
