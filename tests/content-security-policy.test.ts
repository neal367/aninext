import { describe, expect, test } from "bun:test";

import { contentSecurityPolicy } from "@/lib/content-security-policy";

describe("contentSecurityPolicy", () => {
  test("development allows React eval and the analytics debug script", () => {
    const csp = contentSecurityPolicy(true);

    expect(csp).toContain(
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://va.vercel-scripts.com",
    );
    expect(csp).toContain(
      "connect-src 'self' https://vitals.vercel-insights.com https://va.vercel-scripts.com",
    );
    expect(csp).not.toContain("graphql.anilist.co");
    expect(csp).not.toContain("upgrade-insecure-requests");
  });

  test("production keeps the strict script policy and HTTPS upgrade", () => {
    const csp = contentSecurityPolicy(false);

    expect(csp).not.toContain("unsafe-eval");
    expect(csp).not.toContain("va.vercel-scripts.com");
    expect(csp).toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).toContain("upgrade-insecure-requests");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  test("production can omit the HTTPS upgrade for local HTTP smoke runs", () => {
    const csp = contentSecurityPolicy(false, false);
    expect(csp).not.toContain("upgrade-insecure-requests");
    expect(csp).toContain("script-src 'self' 'unsafe-inline'");
  });
});
