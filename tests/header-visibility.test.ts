import { describe, expect, test } from "bun:test";

import { nextHeaderVisibility } from "@/lib/header-visibility";

describe("nextHeaderVisibility", () => {
  test("stays visible near the top and on tiny scroll jitter", () => {
    expect(nextHeaderVisibility("visible", 0, 24)).toBe("visible");
    expect(nextHeaderVisibility("visible", 90, 96)).toBe("visible");
    expect(nextHeaderVisibility("visible", 200, 203)).toBe("visible");
  });

  test("hides when scrolling down past the threshold", () => {
    expect(nextHeaderVisibility("visible", 90, 100)).toBe("hidden");
    expect(nextHeaderVisibility("hidden", 500, 600)).toBe("hidden");
  });

  test("reveals on upward scroll or returning near the top", () => {
    expect(nextHeaderVisibility("hidden", 500, 490)).toBe("visible");
    expect(nextHeaderVisibility("hidden", 500, 497)).toBe("hidden");
    expect(nextHeaderVisibility("hidden", 120, 60)).toBe("visible");
    expect(nextHeaderVisibility("hidden", 40, 30)).toBe("visible");
  });
});
