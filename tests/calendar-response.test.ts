import { describe, expect, test } from "bun:test";

import { AniListError } from "@/lib/anilist-errors";
import { calendarErrorResponse } from "@/lib/calendar-response";

describe("calendarErrorResponse", () => {
  test("turns source failures into a 503 with Retry-After", async () => {
    const response = calendarErrorResponse(
      new AniListError("AniList rate limit hit", "rate_limited", 38, 429),
    );
    if (!response) throw new Error("expected a response");

    expect(response.status).toBe(503);
    expect(response.headers.get("Retry-After")).toBe("38");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.text()).toContain("temporarily unavailable");
  });

  test("uses a sensible default retry and clamps extreme values", () => {
    const network = calendarErrorResponse(new AniListError("timed out", "network"));
    expect(network?.headers.get("Retry-After")).toBe("30");

    const huge = calendarErrorResponse(new AniListError("busy", "rate_limited", 99_999, 429));
    expect(huge?.headers.get("Retry-After")).toBe("3600");
  });

  test("lets unexpected bugs bubble to the framework", () => {
    expect(calendarErrorResponse(new Error("unexpected"))).toBeNull();
  });
});
