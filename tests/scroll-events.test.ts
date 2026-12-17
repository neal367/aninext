import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from "bun:test";

import { subscribeWindowScroll } from "@/lib/scroll-events";

import { installDom } from "./dom";

beforeAll(() => {
  installDom();
});

let frames: FrameRequestCallback[] = [];

beforeEach(() => {
  jest.useFakeTimers();
  frames = [];
  globalThis.requestAnimationFrame = (callback: FrameRequestCallback) => {
    frames.push(callback);
    return frames.length;
  };
  globalThis.cancelAnimationFrame = () => {};
  window.requestAnimationFrame = globalThis.requestAnimationFrame;
  window.cancelAnimationFrame = globalThis.cancelAnimationFrame;
});

afterEach(() => {
  jest.useRealTimers();
});

describe("subscribeWindowScroll", () => {
  test("shares one animation frame across listeners and stops when all unsubscribe", () => {
    const first = jest.fn();
    const second = jest.fn();
    const unsubscribeFirst = subscribeWindowScroll(first);
    const unsubscribeSecond = subscribeWindowScroll(second);

    window.dispatchEvent(new Event("scroll"));
    window.dispatchEvent(new Event("scroll"));
    expect(frames).toHaveLength(1);

    frames.shift()?.(0);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);

    unsubscribeFirst();
    window.dispatchEvent(new Event("scroll"));
    frames.shift()?.(0);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(2);

    unsubscribeSecond();
    window.dispatchEvent(new Event("scroll"));
    expect(frames).toHaveLength(0);
  });
});
