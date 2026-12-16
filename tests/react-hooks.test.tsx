import { afterEach, beforeAll, describe, expect, jest, test } from "bun:test";
import { renderToString } from "react-dom/server";

import { useDebouncedCallback } from "@/features/anime/hooks/use-debounced-callback";
import { useInfiniteScroll } from "@/features/anime/hooks/use-infinite-scroll";
import { useNow } from "@/features/anime/hooks/use-now";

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
