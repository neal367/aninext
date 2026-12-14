import { describe, expect, test } from "bun:test";

import { parseEnv } from "@/lib/env";

describe("parseEnv", () => {
  test("applies defaults when nothing is set", () => {
    expect(parseEnv({})).toEqual({
      anilistEndpoint: "https://graphql.anilist.co",
      siteUrl: "https://ani-next.vercel.app",
      errorReportUrl: undefined,
      errorReportToken: undefined,
    });
  });

  test("accepts valid overrides and trims trailing slashes", () => {
    expect(
      parseEnv({
        ANILIST_ENDPOINT: "https://staging.example.com/graphql/",
        NEXT_PUBLIC_SITE_URL: "https://example.com/",
        ERROR_REPORT_URL: "https://collector.example.com/hook",
        ERROR_REPORT_TOKEN: "secret",
      }),
    ).toEqual({
      anilistEndpoint: "https://staging.example.com/graphql",
      siteUrl: "https://example.com",
      errorReportUrl: "https://collector.example.com/hook",
      errorReportToken: "secret",
    });
  });

  test("treats blank values as unset", () => {
    const parsed = parseEnv({ ANILIST_ENDPOINT: "  ", ERROR_REPORT_TOKEN: "" });
    expect(parsed.anilistEndpoint).toBe("https://graphql.anilist.co");
    expect(parsed.errorReportToken).toBeUndefined();
  });

  test("rejects non-http(s) and malformed URLs with an ArkType summary", () => {
    expect(() => parseEnv({ ANILIST_ENDPOINT: "mailto:ops@example.com" })).toThrow(
      /Invalid environment configuration/,
    );
    expect(() => parseEnv({ NEXT_PUBLIC_SITE_URL: "not a url" })).toThrow(
      /Invalid environment configuration/,
    );
    expect(() => parseEnv({ ERROR_REPORT_URL: "ftp://example.com/hook" })).toThrow(
      /Invalid environment configuration/,
    );
  });
});
