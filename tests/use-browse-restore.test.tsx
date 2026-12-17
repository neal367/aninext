import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from "bun:test";

import { useBrowseRestore } from "@/features/anime/hooks/use-browse-restore";

import { installDom } from "./dom";

let rtl: typeof import("@testing-library/react/pure");

type RestoreProps = Parameters<typeof useBrowseRestore>[0];

let frames: FrameRequestCallback[] = [];
let scrollY = 0;
let scrollHeight = 0;
let innerHeight = 0;
let scrollCalls: number[] = [];

beforeAll(async () => {
  installDom();
  rtl = await import("@testing-library/react/pure");
});

beforeEach(() => {
  jest.useFakeTimers();
  frames = [];
  scrollY = 0;
  scrollHeight = 0;
  innerHeight = 0;
  scrollCalls = [];
  globalThis.requestAnimationFrame = (callback: FrameRequestCallback) => {
    frames.push(callback);
    return frames.length;
  };
  globalThis.cancelAnimationFrame = () => {};
  window.requestAnimationFrame = globalThis.requestAnimationFrame;
  window.cancelAnimationFrame = globalThis.cancelAnimationFrame;
  window.scrollTo = (options?: ScrollToOptions | number) => {
    const top = typeof options === "number" ? options : (options?.top ?? 0);
    scrollY = Math.max(0, top);
    scrollCalls.push(top);
  };
  Object.defineProperty(window, "scrollY", { configurable: true, get: () => scrollY });
  Object.defineProperty(window, "innerHeight", { configurable: true, get: () => innerHeight });
  Object.defineProperty(document.documentElement, "scrollHeight", {
    configurable: true,
    get: () => scrollHeight,
  });
});

afterEach(() => {
  rtl.cleanup();
  jest.useRealTimers();
});

describe("useBrowseRestore", () => {
  test("refills pages up to the saved depth, syncs the cursor, then restores scroll", async () => {
    innerHeight = 500;
    scrollHeight = 2_000;
    const loadPage = jest.fn(async (_page: number) => ({ hasMore: true }));
    const setHasMore = jest.fn();
    const syncPage = jest.fn();
    const base: RestoreProps = {
      targetPages: 3,
      scrollY: 800,
      loadedPages: 1,
      hasMore: true,
      loadPage,
      setHasMore,
      syncPage,
    };

    const { rerender, unmount } = rtl.renderHook((props: RestoreProps) => useBrowseRestore(props), {
      initialProps: base,
    });

    await rtl.act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(loadPage).toHaveBeenCalledTimes(1);
    expect(loadPage).toHaveBeenCalledWith(2);
    expect(setHasMore).toHaveBeenCalledWith(true);

    await rtl.act(async () => {
      rerender({ ...base, loadedPages: 2 });
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(loadPage).toHaveBeenLastCalledWith(3);

    await rtl.act(async () => {
      rerender({ ...base, loadedPages: 3 });
      await Promise.resolve();
    });
    expect(syncPage).toHaveBeenCalledWith(3);
    expect(scrollCalls).toEqual([800]);
    expect(scrollY).toBe(800);
    unmount();
  });

  test("stops restoring when the reader takes over during replay", async () => {
    const loadPage = jest.fn(async (_page: number) => ({ hasMore: true }));
    const setHasMore = jest.fn();
    const syncPage = jest.fn();
    const base: RestoreProps = {
      targetPages: 2,
      scrollY: 800,
      loadedPages: 1,
      hasMore: true,
      loadPage,
      setHasMore,
      syncPage,
    };

    const { rerender, unmount } = rtl.renderHook((props: RestoreProps) => useBrowseRestore(props), {
      initialProps: base,
    });

    await rtl.act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(loadPage).toHaveBeenCalledWith(2);

    window.dispatchEvent(new Event("wheel"));
    await rtl.act(async () => {
      rerender({ ...base, loadedPages: 2 });
      await Promise.resolve();
    });
    expect(syncPage).toHaveBeenCalledWith(2);
    expect(scrollCalls).toEqual([]);
    unmount();
  });
});
