import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from "bun:test";

import { bindScrollIntent, restoreScrollPosition } from "@/lib/scroll-restore";

import { installDom } from "./dom";

beforeAll(() => {
  installDom();
});

type Frame = FrameRequestCallback;
let frames: Frame[] = [];
let scrollY = 0;
let scrollHeight = 0;
let innerHeight = 0;
let scrollCalls: number[] = [];

beforeEach(() => {
  jest.useFakeTimers();
  frames = [];
  scrollY = 0;
  scrollHeight = 0;
  innerHeight = 0;
  scrollCalls = [];
  globalThis.requestAnimationFrame = (callback: Frame) => {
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
  jest.useRealTimers();
});

describe("bindScrollIntent", () => {
  test("calls back on wheel, touch, pointer and paging keys, then unbinds", () => {
    const onIntent = jest.fn();
    const unbind = bindScrollIntent(onIntent);

    window.dispatchEvent(new Event("wheel"));
    window.dispatchEvent(new Event("touchstart"));
    window.dispatchEvent(new Event("pointerdown"));
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "PageDown" }));
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
    expect(onIntent).toHaveBeenCalledTimes(4);

    unbind();
    window.dispatchEvent(new Event("wheel"));
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "End" }));
    expect(onIntent).toHaveBeenCalledTimes(4);
  });
});

describe("restoreScrollPosition", () => {
  test("waits until the streamed document is tall enough, then lands instantly", () => {
    innerHeight = 500;
    scrollHeight = 700;
    restoreScrollPosition(800, { tolerance: 1, listenForIntent: false });
    expect(scrollCalls).toEqual([]);
    expect(frames).toHaveLength(1);

    scrollHeight = 2_000;
    const frame = frames.shift();
    frame?.(0);
    expect(scrollY).toBe(800);
    expect(scrollCalls).toEqual([800]);
    expect(frames).toHaveLength(0);
  });

  test("gives up after maxFrames instead of spinning forever", () => {
    innerHeight = 500;
    scrollHeight = 600;
    restoreScrollPosition(800, { tolerance: 1, maxFrames: 2, listenForIntent: false });

    let guard = 0;
    while (frames.length > 0 && guard < 10) {
      guard += 1;
      const frame = frames.shift();
      frame?.(0);
    }
    expect(scrollCalls).toEqual([]);
    expect(frames).toHaveLength(0);
    expect(guard).toBe(2);
  });

  test("holds the position against drift and stops on scroll intent", () => {
    innerHeight = 500;
    scrollHeight = 2_000;
    restoreScrollPosition(800, {
      tolerance: 8,
      holdMs: 300,
      holdTickMs: 100,
    });
    expect(scrollY).toBe(800);
    expect(scrollCalls).toEqual([800]);

    scrollY = 100;
    jest.advanceTimersByTime(100);
    expect(scrollY).toBe(800);

    // A reader gesture hands the viewport back immediately.
    window.dispatchEvent(new Event("wheel"));
    scrollY = 50;
    jest.advanceTimersByTime(500);
    expect(scrollY).toBe(50);
    expect(scrollCalls).toEqual([800, 800]);
  });
});
