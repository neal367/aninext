import { afterEach, beforeAll, describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";

import { AutoScrollList } from "@/components/ui/auto-scroll-list";
import { ScrollRail } from "@/components/ui/scroll-rail";

import { installDom } from "./dom";

let rtl: typeof import("@testing-library/react/pure");

beforeAll(async () => {
  installDom();
  rtl = await import("@testing-library/react/pure");
});

afterEach(() => {
  rtl.cleanup();
});

function stubMatchMedia(matches = false): () => void {
  const original = window.matchMedia;
  window.matchMedia = () => ({
    matches,
    media: "",
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  });
  return () => {
    window.matchMedia = original;
  };
}

type StubAnimation = {
  playState: AnimationPlayState;
  currentTime: number | null;
  play: () => void;
  pause: () => void;
  cancel: () => void;
};

function stubLoopLayout(horizontal: boolean) {
  const animations: {
    animation: StubAnimation;
    keyframes: unknown;
    options: unknown;
  }[] = [];
  const originalAnimate = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "animate");
  const originalRect = HTMLElement.prototype.getBoundingClientRect;
  const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");
  const originalClientHeight = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    "clientHeight",
  );
  const originalIntersectionObserver = globalThis.IntersectionObserver;
  const originalRaf = globalThis.requestAnimationFrame;
  const originalCancelRaf = globalThis.cancelAnimationFrame;
  const originalWindowRaf = window.requestAnimationFrame;
  const originalWindowCancelRaf = window.cancelAnimationFrame;

  const raf = (callback: FrameRequestCallback) =>
    setTimeout(() => callback(performance.now()), 0) as unknown as number;
  const cancelRaf = (id: number) => clearTimeout(id as unknown as ReturnType<typeof setTimeout>);
  globalThis.requestAnimationFrame = raf;
  globalThis.cancelAnimationFrame = cancelRaf;
  window.requestAnimationFrame = raf;
  window.cancelAnimationFrame = cancelRaf;

  class ImmediateIntersectionObserver {
    root = null;
    rootMargin = "";
    thresholds = [];
    private callback: IntersectionObserverCallback;
    constructor(callback: IntersectionObserverCallback) {
      this.callback = callback;
    }
    observe(target: Element) {
      this.callback(
        [{ isIntersecting: true, target } as IntersectionObserverEntry],
        this as unknown as IntersectionObserver,
      );
    }
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  }
  globalThis.IntersectionObserver =
    ImmediateIntersectionObserver as unknown as typeof IntersectionObserver;

  Object.defineProperty(HTMLElement.prototype, "animate", {
    configurable: true,
    writable: true,
    value(keyframes: unknown, options: unknown) {
      const animation: StubAnimation = {
        playState: "running",
        currentTime: null,
        play() {
          this.playState = "running";
        },
        pause() {
          this.playState = "paused";
        },
        cancel() {
          this.playState = "idle";
        },
      };
      animations.push({ animation, keyframes, options });
      return animation;
    },
  });
  HTMLElement.prototype.getBoundingClientRect = function () {
    const group = this.getAttribute("data-rail-group") ?? this.getAttribute("data-list-group");
    if (group === "primary") {
      return {
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        width: horizontal ? 640 : 300,
        height: horizontal ? 200 : 900,
        right: horizontal ? 640 : 300,
        bottom: horizontal ? 200 : 900,
        toJSON: () => ({}),
      };
    }
    return originalRect.call(this);
  };
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get: () => 300,
  });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get: () => (horizontal ? 200 : 300),
  });

  return {
    animations,
    restore() {
      if (originalAnimate) {
        Object.defineProperty(HTMLElement.prototype, "animate", originalAnimate);
      } else {
        delete (HTMLElement.prototype as unknown as { animate?: unknown }).animate;
      }
      HTMLElement.prototype.getBoundingClientRect = originalRect;
      if (originalClientWidth) {
        Object.defineProperty(HTMLElement.prototype, "clientWidth", originalClientWidth);
      } else {
        delete (HTMLElement.prototype as unknown as { clientWidth?: unknown }).clientWidth;
      }
      if (originalClientHeight) {
        Object.defineProperty(HTMLElement.prototype, "clientHeight", originalClientHeight);
      } else {
        delete (HTMLElement.prototype as unknown as { clientHeight?: unknown }).clientHeight;
      }
      globalThis.IntersectionObserver = originalIntersectionObserver;
      globalThis.requestAnimationFrame = originalRaf;
      globalThis.cancelAnimationFrame = originalCancelRaf;
      window.requestAnimationFrame = originalWindowRaf;
      window.cancelAnimationFrame = originalWindowCancelRaf;
    },
  };
}

describe("ScrollRail", () => {
  test("exposes a keyboard-scrollable region and pages with arrow keys", () => {
    const calls: unknown[] = [];
    const originalScrollBy = HTMLElement.prototype.scrollBy;
    HTMLElement.prototype.scrollBy = (options?: ScrollToOptions | number, y?: number) => {
      calls.push(typeof options === "number" ? { left: options, top: y } : options);
    };
    const restoreMatchMedia = stubMatchMedia();
    try {
      const { getByRole, getByText } = rtl.render(
        <ScrollRail label="Demo rail">
          <div>one</div>
          <div>two</div>
        </ScrollRail>,
      );
      const region = getByRole("region", { name: "Demo rail" });
      expect(region.tabIndex).toBe(0);
      expect(getByText("one")).toBeTruthy();

      rtl.fireEvent.keyDown(region, { key: "ArrowRight" });
      rtl.fireEvent.keyDown(region, { key: "ArrowLeft" });
      expect(calls).toEqual([
        { left: 240, behavior: "smooth" },
        { left: -240, behavior: "smooth" },
      ]);
    } finally {
      HTMLElement.prototype.scrollBy = originalScrollBy;
      restoreMatchMedia();
    }
  });

  test("auto-loop copies stay hidden from the accessibility tree and tab order", () => {
    const restoreMatchMedia = stubMatchMedia();
    try {
      const { getByRole } = rtl.render(
        <ScrollRail label="Loop rail" autoLoop>
          <button type="button">one</button>
        </ScrollRail>,
      );
      const region = getByRole("region", { name: "Loop rail" });
      expect(region.querySelectorAll("button")).toHaveLength(2);
      expect(region.getAttribute("data-scroll-rail-loop")).toBe("ready");

      const clone = region.querySelector('[data-rail-group="clone"]');
      expect(clone?.getAttribute("aria-hidden")).toBe("true");
      expect(clone?.querySelector("button")?.tabIndex).toBe(-1);
    } finally {
      restoreMatchMedia();
    }
  });

  test("server HTML omits the marquee clone until hydration", () => {
    const railHtml = renderToString(
      <ScrollRail label="Loop rail" autoLoop>
        <button type="button">one</button>
      </ScrollRail>,
    );
    expect(railHtml).not.toContain('data-rail-group="clone"');
    expect(railHtml).toContain('data-rail-group="primary"');
    expect(railHtml.match(/<button/g)).toHaveLength(1);

    const listHtml = renderToString(
      <AutoScrollList label="Ledger" className="h-64">
        <li>row one</li>
      </AutoScrollList>,
    );
    expect(listHtml).not.toContain('data-list-group="clone"');
    expect(listHtml).toContain('data-list-group="primary"');
    expect(listHtml.match(/<li>/g)).toHaveLength(1);
  });

  test("auto-loop falls back to manual arrows when reduced motion disables the transform", async () => {
    const restoreMatchMedia = stubMatchMedia(true);
    const env = stubLoopLayout(true);
    try {
      const { getByRole } = rtl.render(
        <ScrollRail label="Loop rail" autoLoop>
          <button type="button">one</button>
        </ScrollRail>,
      );
      const region = getByRole("region", { name: "Loop rail" });
      await rtl.waitFor(() => {
        expect(getByRole("button", { name: "Scroll Loop rail left" })).toBeTruthy();
        expect(getByRole("button", { name: "Scroll Loop rail right" })).toBeTruthy();
      });
      expect(region.getAttribute("data-scroll-rail-mode")).toBeNull();
      expect(env.animations).toHaveLength(0);
    } finally {
      env.restore();
      restoreMatchMedia();
    }
  });

  test("auto-loop uses a transform animation track and honors pause/resume", async () => {
    const restoreMatchMedia = stubMatchMedia();
    const env = stubLoopLayout(true);
    try {
      const { getByRole, getByLabelText } = rtl.render(
        <ScrollRail label="Loop rail" autoLoop>
          <button type="button">one</button>
        </ScrollRail>,
      );
      const region = getByRole("region", { name: "Loop rail" });
      await rtl.waitFor(() => {
        expect(region.getAttribute("data-scroll-rail-mode")).toBe("transform");
      });
      expect(region.getAttribute("data-scroll-rail-mode")).toBe("transform");
      expect(env.animations).toHaveLength(1);
      const first = env.animations[0];
      if (!first) throw new Error("expected an animation");
      const { animation, keyframes, options } = first;
      expect(animation.playState).toBe("running");
      expect(options).toMatchObject({ iterations: Infinity, easing: "linear" });
      expect(keyframes).toEqual([
        { transform: "translate3d(0px, 0px, 0px)" },
        { transform: "translate3d(-640px, 0px, 0px)" },
      ]);

      rtl.fireEvent.click(getByLabelText("Pause auto-scroll for Loop rail"));
      expect(animation.playState).toBe("paused");
      rtl.fireEvent.click(getByLabelText("Resume auto-scroll for Loop rail"));
      expect(animation.playState).toBe("running");
    } finally {
      env.restore();
      restoreMatchMedia();
    }
  });
});

describe("AutoScrollList", () => {
  test("duplicates rows out of the tab order for a seamless vertical loop", () => {
    const restoreMatchMedia = stubMatchMedia();
    try {
      const { container } = rtl.render(
        <AutoScrollList label="Ledger" className="h-64">
          <li>
            <button type="button">row one</button>
          </li>
        </AutoScrollList>,
      );
      expect(container.querySelectorAll('[data-list-group="primary"] li')).toHaveLength(1);
      const clone = container.querySelector('[data-list-group="clone"]');
      expect(clone?.getAttribute("aria-hidden")).toBe("true");
      expect(clone?.querySelector("button")?.tabIndex).toBe(-1);
    } finally {
      restoreMatchMedia();
    }
  });

  test("vertical loop skips the transform animation under reduced motion", async () => {
    const restoreMatchMedia = stubMatchMedia(true);
    const env = stubLoopLayout(false);
    try {
      const { container } = rtl.render(
        <AutoScrollList label="Ledger" className="h-64">
          <li>
            <button type="button">row one</button>
          </li>
        </AutoScrollList>,
      );
      await rtl.waitFor(() => {
        expect(container.querySelector("[data-list-group='clone']")).toBeTruthy();
      });
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(container.querySelector("[data-scroll-rail-mode]")).toBeNull();
      expect(env.animations).toHaveLength(0);
    } finally {
      env.restore();
      restoreMatchMedia();
    }
  });

  test("vertical loop uses a transform animation track", async () => {
    const restoreMatchMedia = stubMatchMedia();
    const env = stubLoopLayout(false);
    try {
      const { container } = rtl.render(
        <AutoScrollList label="Ledger" className="h-64">
          <li>
            <button type="button">row one</button>
          </li>
        </AutoScrollList>,
      );
      await rtl.waitFor(() => {
        expect(
          container
            .querySelector<HTMLElement>("[data-scroll-rail-mode]")
            ?.getAttribute("data-scroll-rail-mode"),
        ).toBe("transform");
      });
      const viewport = container.querySelector<HTMLElement>("[data-scroll-rail-mode]");
      expect(viewport?.getAttribute("data-scroll-rail-mode")).toBe("transform");
      expect(env.animations).toHaveLength(1);
      const first = env.animations[0];
      if (!first) throw new Error("expected an animation");
      const { animation, keyframes } = first;
      expect(animation.playState).toBe("running");
      expect(keyframes).toEqual([
        { transform: "translate3d(0px, 0px, 0px)" },
        { transform: "translate3d(0px, -900px, 0px)" },
      ]);
    } finally {
      env.restore();
      restoreMatchMedia();
    }
  });
});
