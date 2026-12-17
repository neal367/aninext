import { afterEach, beforeAll, describe, expect, jest, mock, test } from "bun:test";

import { installDom } from "./dom";

let refreshCount = 0;

void mock.module("next/navigation", () => ({
  useRouter: () => ({
    refresh: () => {
      refreshCount += 1;
    },
  }),
}));

let rtl: typeof import("@testing-library/react/pure");
let SourceErrorPanel: typeof import("@/components/ui/source-error").SourceErrorPanel;

beforeAll(async () => {
  installDom();
  rtl = await import("@testing-library/react/pure");
  ({ SourceErrorPanel } = await import("@/components/ui/source-error"));
});

afterEach(() => {
  jest.useRealTimers();
  rtl.cleanup();
  refreshCount = 0;
});

describe("SourceErrorPanel recovery", () => {
  test("counts down and auto-refreshes retryable failures, then restarts the cycle", async () => {
    jest.useFakeTimers();
    const { getByText, unmount } = rtl.render(
      <SourceErrorPanel
        info={{ kind: "rate_limited", message: "AniList rate limit hit", retryAfterSeconds: 3 }}
      />,
    );

    expect(getByText("Retrying in 3s")).toBeTruthy();
    rtl.act(() => {
      jest.advanceTimersByTime(1_000);
    });
    expect(getByText("Retrying in 2s")).toBeTruthy();
    rtl.act(() => {
      jest.advanceTimersByTime(1_000);
    });
    expect(getByText("Retrying in 1s")).toBeTruthy();
    rtl.act(() => {
      jest.advanceTimersByTime(1_000);
    });
    expect(getByText("Retrying in 0s")).toBeTruthy();
    rtl.act(() => {
      jest.advanceTimersByTime(250);
    });

    expect(refreshCount).toBe(1);
    expect(getByText("Retrying in 3s")).toBeTruthy();
    unmount();
  });

  test("pauses auto-retry while the tab is hidden and resumes when visible", () => {
    jest.useFakeTimers();
    let visibility: DocumentVisibilityState = "visible";
    const original = Object.getOwnPropertyDescriptor(document, "visibilityState");
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => visibility,
    });
    const setVisibility = (next: DocumentVisibilityState) => {
      visibility = next;
      rtl.act(() => {
        document.dispatchEvent(new Event("visibilitychange"));
      });
    };

    try {
      const { getByText, unmount } = rtl.render(
        <SourceErrorPanel info={{ kind: "rate_limited", message: "busy", retryAfterSeconds: 3 }} />,
      );
      rtl.act(() => {
        jest.advanceTimersByTime(1_000);
      });
      expect(getByText("Retrying in 2s")).toBeTruthy();

      setVisibility("hidden");
      rtl.act(() => {
        jest.advanceTimersByTime(5_000);
      });
      expect(getByText("Retrying in 2s")).toBeTruthy();
      expect(refreshCount).toBe(0);

      setVisibility("visible");
      rtl.act(() => {
        jest.advanceTimersByTime(1_000);
      });
      expect(getByText("Retrying in 1s")).toBeTruthy();
      rtl.act(() => {
        jest.advanceTimersByTime(1_000);
      });
      rtl.act(() => {
        jest.advanceTimersByTime(250);
      });
      expect(refreshCount).toBe(1);
      expect(getByText("Retrying in 3s")).toBeTruthy();
      unmount();
    } finally {
      if (original) Object.defineProperty(document, "visibilityState", original);
      else Reflect.deleteProperty(document, "visibilityState");
    }
  });

  test("clamps long retry hints to 60 seconds", () => {
    const { getByText } = rtl.render(
      <SourceErrorPanel
        info={{ kind: "circuit_open", message: "paused", retryAfterSeconds: 300 }}
      />,
    );

    expect(getByText("Retrying in 60s")).toBeTruthy();
  });

  test("resets the countdown when a new retry hint arrives", () => {
    jest.useFakeTimers();
    const { getByText, rerender, unmount } = rtl.render(
      <SourceErrorPanel info={{ kind: "rate_limited", message: "busy", retryAfterSeconds: 3 }} />,
    );
    rtl.act(() => {
      jest.advanceTimersByTime(1_000);
    });
    expect(getByText("Retrying in 2s")).toBeTruthy();

    rerender(
      <SourceErrorPanel info={{ kind: "rate_limited", message: "busy", retryAfterSeconds: 5 }} />,
    );
    expect(getByText("Retrying in 5s")).toBeTruthy();
    unmount();
  });

  test("offers a manual Try again button for non-retryable failures", () => {
    const { getByRole } = rtl.render(
      <SourceErrorPanel info={{ kind: "network", message: "timed out" }} />,
    );
    const button = getByRole("button", { name: "Try again" });

    rtl.act(() => {
      rtl.fireEvent.click(button);
    });
    expect(refreshCount).toBe(1);
  });
});
