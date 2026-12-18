import { describe, expect, test } from "bun:test";

import { addDays, todayInOffset } from "@/lib/date";

import { proxy } from "../proxy";

import type { NextRequest } from "next/server";

function request(path: string) {
  const url = new URL(`https://example.test${path}`);
  return {
    nextUrl: url,
    url: url.toString(),
    cookies: {
      get: (name: string) => (name === "tz_offset" ? { value: "420" } : undefined),
    },
  } as unknown as NextRequest;
}

describe("airing proxy redirects", () => {
  const today = todayInOffset(420);

  test("redirects bare /airing to the visitor's today with HTTP 307", () => {
    const response = proxy(request("/airing"));
    expect(response?.status).toBe(307);
    expect(response?.headers.get("location")).toBe(`https://example.test/airing/${today}`);
  });

  test("preserves a valid ?day= target on bare /airing", () => {
    const day = addDays(today, 2);
    const response = proxy(request(`/airing?day=${day}`));
    expect(response?.headers.get("location")).toBe(`https://example.test/airing/${day}`);
  });

  test("carries surviving query params onto the canonical day URL", () => {
    const day = addDays(today, 2);
    const response = proxy(request(`/airing?day=${day}&format=tv`));
    expect(response?.headers.get("location")).toBe(`https://example.test/airing/${day}?format=tv`);
  });

  test("redirects invalid and out-of-window days to today", () => {
    for (const path of ["/airing/bad", "/airing/1970-01-01", `/airing/${addDays(today, 40)}`]) {
      const response = proxy(request(path));
      expect(response?.status).toBe(307);
      expect(response?.headers.get("location")).toBe(`https://example.test/airing/${today}`);
    }
  });

  test("lets valid days and the calendar route through", () => {
    for (const path of [`/airing/${today}`, "/airing/calendar.ics"]) {
      expect(proxy(request(path))).toBeUndefined();
    }
  });
});
