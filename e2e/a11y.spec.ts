import AxeBuilder from "@axe-core/playwright";

import { expect, test } from "./fixtures";

import type { Page } from "@playwright/test";

test.describe.configure({ timeout: 120_000 });

const today = new Date().toISOString().slice(0, 10);

const DESKTOP_ROUTES = [
  "/",
  "/anime/trending",
  "/manga/trending",
  "/anime/21",
  "/manga/105778",
  `/airing/${today}`,
  "/search?q=luffy&type=anime",
  "/reviews",
  "/genre/Action",
] as const;

const MOBILE_ROUTES = ["/", "/anime/trending", "/search?q=luffy&type=anime"] as const;

/** Dynamic holes stream after the static shell; audit the finished page, not skeletons. */
async function waitForStreamedContent(page: Page): Promise<boolean> {
  try {
    await page.waitForFunction(
      () => {
        const main = document.querySelector("main#main-content");
        return main !== null && main.querySelectorAll(".shimmer").length === 0;
      },
      undefined,
      { timeout: 30_000 },
    );
    return true;
  } catch {
    return false;
  }
}

async function auditRoute(page: Page, baseUrl: string, path: string, label: string) {
  const name = `${label}${path}`;
  let response: Awaited<ReturnType<Page["goto"]>>;
  try {
    response = await page.goto(`${baseUrl}${path}`, {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
  } catch (error) {
    expect
      .soft(false, `${name}: ${error instanceof Error ? error.message : String(error)}`)
      .toBe(true);
    return;
  }
  expect.soft(response?.status(), `${name}: expected 200`).toBe(200);
  await page.waitForSelector("main#main-content", { timeout: 15_000 });
  const finished = await waitForStreamedContent(page);
  expect
    .soft(finished, `${name}: streamed content did not finish (skeleton still present)`)
    .toBe(true);
  await page.waitForTimeout(300);

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const violations = results.violations.map((violation) => {
    const targets = violation.nodes
      .slice(0, 3)
      .map((node) => node.target.join(" "))
      .join(" | ");
    return `${name} [${violation.impact ?? "unknown"}] ${violation.id}: ${violation.help} (${violation.nodes.length} node(s)) — ${targets}`;
  });
  console.log(`${name}: ${results.violations.length} axe violation(s)`);
  expect.soft(results.violations.length, violations.join("\n")).toBe(0);
}

test("WCAG desktop audit @desktop", async ({ page, smokeBaseUrl }) => {
  for (const path of DESKTOP_ROUTES) {
    await test.step(path, () => auditRoute(page, smokeBaseUrl, path, ""));
  }
});

test("WCAG mobile audit @mobile", async ({ page, smokeBaseUrl }) => {
  for (const path of MOBILE_ROUTES) {
    await test.step(path, () => auditRoute(page, smokeBaseUrl, path, "(mobile) "));
  }
});
