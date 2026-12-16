import { beforeEach, describe, expect, mock, test } from "bun:test";

import { AniListError } from "@/lib/anilist-errors";

import type { AiringScheduleNode, Media } from "@/features/anime/types/anime";

async function rejectionOf(run: () => Promise<unknown>): Promise<unknown> {
  try {
    await run();
  } catch (error) {
    return error;
  }
  throw new Error("expected the route handler to reject");
}

const media: Media = {
  id: 16498,
  title: { english: "Attack on Titan" },
  coverImage: {},
  genres: [],
};

interface CalendarHandlers {
  airingWeek: (
    start: number,
    end: number,
  ) => Promise<{
    items: AiringScheduleNode[];
    hasNextPage: boolean;
    truncated: boolean;
    error?: { kind: "network"; message: string };
  }>;
  animeCalendar: (id: number) => Promise<
    | {
        media: Media;
        schedule: AiringScheduleNode[];
      }
    | { error: { kind: "network"; message: string } }
    | null
  >;
}

let handlers: CalendarHandlers;

void mock.module("server-only", () => ({}));
void mock.module("next/server", () => ({
  connection: async () => {},
}));
void mock.module("@/features/anime/anime-queries", () => ({
  getAiringCalendarItems: (start: number, end: number) => handlers.airingWeek(start, end),
  getAnimeCalendar: (id: number) => handlers.animeCalendar(id),
}));

const { GET: airingCalendarRoute } = await import("@/app/airing/calendar.ics/route");
const { GET: animeCalendarRoute } = await import("@/app/(browse)/anime/[id]/calendar.ics/route");

beforeEach(() => {
  handlers = {
    airingWeek: async () => ({ items: [], hasNextPage: false, truncated: false }),
    animeCalendar: async () => null,
  };
});

describe("airing calendar route", () => {
  test("returns a text/calendar feed with only the upcoming seven-day window", async () => {
    const now = Math.floor(Date.now() / 1000);
    const soon = now + 3_600;
    const daySeven = now + 7 * 86_400 - 60;
    const tooFar = now + 10 * 86_400;
    let receivedWindow: [number, number] | undefined;
    handlers.airingWeek = async (start, end) => {
      receivedWindow = [start, end];
      return {
        items: [
          { episode: 1, airingAt: soon, media },
          { episode: 3, airingAt: daySeven, media },
          { episode: 2, airingAt: tooFar, media },
        ],
        hasNextPage: false,
        truncated: false,
      };
    };

    const response = await airingCalendarRoute();

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("text/calendar; charset=utf-8");
    expect(response.headers.get("Content-Disposition")).toContain("aninext-airing.ics");
    expect(response.headers.get("Cache-Control")).toContain("s-maxage=3600");
    if (!receivedWindow) throw new Error("expected the airing window to be requested");
    expect(receivedWindow[1] - receivedWindow[0]).toBe(9 * 86_400);
    const body = await response.text();
    expect(body).toContain("BEGIN:VCALENDAR");
    expect(body).toContain("SUMMARY:Attack on Titan — Episode 1");
    expect(body).toContain("SUMMARY:Attack on Titan — Episode 3");
    expect(body).not.toContain("Episode 2");
  });

  test("turns expected AniList failures into 503 with Retry-After", async () => {
    handlers.airingWeek = async () => {
      throw new AniListError("AniList rate limit hit", "rate_limited", 38, 429);
    };

    const response = await airingCalendarRoute();

    expect(response.status).toBe(503);
    expect(response.headers.get("Retry-After")).toBe("38");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.text()).toContain("temporarily unavailable");
  });

  test("lets unexpected errors bubble to the framework", async () => {
    handlers.airingWeek = async () => {
      throw new Error("unexpected bug");
    };

    const error = await rejectionOf(airingCalendarRoute);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("unexpected bug");
  });
});

describe("per-title calendar route", () => {
  test("returns 404 for an invalid id without reading AniList", async () => {
    let called = false;
    handlers.animeCalendar = async () => {
      called = true;
      return null;
    };

    const response = await animeCalendarRoute(new Request("http://localhost/"), {
      params: Promise.resolve({ id: "not-an-id" }),
    });

    expect(response.status).toBe(404);
    expect(called).toBe(false);
  });

  test("returns a text/calendar feed for a known title", async () => {
    const airingAt = Math.floor(Date.now() / 1000) + 7_200;
    let requestedId: number | undefined;
    handlers.animeCalendar = async (id) => {
      requestedId = id;
      return {
        media,
        schedule: [{ episode: 7, airingAt, media }],
      };
    };

    const response = await animeCalendarRoute(new Request("http://localhost/"), {
      params: Promise.resolve({ id: "16498" }),
    });

    expect(requestedId).toBe(16498);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Disposition")).toContain("aninext-16498.ics");
    expect(response.headers.get("Cache-Control")).toContain("s-maxage=1800");
    expect(await response.text()).toContain("SUMMARY:Attack on Titan — Episode 7");
  });

  test("returns 404 when the title has no calendar data", async () => {
    handlers.animeCalendar = async () => null;

    const response = await animeCalendarRoute(new Request("http://localhost/"), {
      params: Promise.resolve({ id: "999999" }),
    });

    expect(response.status).toBe(404);
  });

  test("returns 503 when the cached title calendar carries a typed error", async () => {
    handlers.animeCalendar = async () => ({
      error: { kind: "network", message: "AniList request timed out" },
    });

    const response = await animeCalendarRoute(new Request("http://localhost/"), {
      params: Promise.resolve({ id: "16498" }),
    });

    expect(response.status).toBe(503);
    expect(response.headers.get("Retry-After")).toBe("30");
  });

  test("turns expected AniList failures into 503 with Retry-After", async () => {
    handlers.animeCalendar = async () => {
      throw new AniListError("AniList is temporarily unavailable", "circuit_open", 12);
    };

    const response = await animeCalendarRoute(new Request("http://localhost/"), {
      params: Promise.resolve({ id: "16498" }),
    });

    expect(response.status).toBe(503);
    expect(response.headers.get("Retry-After")).toBe("12");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  test("returns 503 when the cached read carries a typed error", async () => {
    handlers.airingWeek = async () => ({
      items: [],
      hasNextPage: false,
      truncated: false,
      error: { kind: "network", message: "AniList request timed out" },
    });

    const response = await airingCalendarRoute();

    expect(response.status).toBe(503);
    expect(response.headers.get("Retry-After")).toBe("30");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  test("lets unexpected errors bubble to the framework", async () => {
    handlers.animeCalendar = async () => {
      throw new Error("unexpected bug");
    };

    const error = await rejectionOf(() =>
      animeCalendarRoute(new Request("http://localhost/"), {
        params: Promise.resolve({ id: "16498" }),
      }),
    );
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("unexpected bug");
  });
});
