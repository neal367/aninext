import AxeBuilder from "@axe-core/playwright";
import { chromium, type BrowserContext, type Page } from "playwright";

import { startLocalServer } from "./local-server";

const failures: string[] = [];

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
  try {
    const response = await page.goto(`${baseUrl}${path}`, {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
    if (response?.status() !== 200) {
      failures.push(`${name}: expected 200, got ${response?.status()}`);
      console.error(`A11Y ${name}: expected 200, got ${response?.status()}`);
      return;
    }
    await page.waitForSelector("main#main-content", { timeout: 15_000 });
    if (!(await waitForStreamedContent(page))) {
      failures.push(`${name}: streamed content did not finish (skeleton still present)`);
      console.error(`A11Y ${name}: streamed content did not finish`);
    }
    await page.waitForTimeout(300);

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();

    for (const violation of results.violations) {
      const sampleTargets = violation.nodes
        .slice(0, 3)
        .map((node) => node.target.join(" "))
        .join(" | ");
      const line = `${name} [${violation.impact ?? "unknown"}] ${violation.id}: ${violation.help} (${violation.nodes.length} node(s)) — ${sampleTargets}`;
      failures.push(line);
      console.error(`A11Y ${line}`);
      for (const node of violation.nodes.slice(0, 3)) {
        console.error(`    html: ${node.html.slice(0, 240)}`);
        if (node.failureSummary)
          console.error(`    why: ${node.failureSummary.replace(/\n/g, " ")}`);
      }
    }
    console.log(`${name}: ${results.violations.length} axe violation(s)`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    failures.push(`${name}: ${message}`);
    console.error(`A11Y ${name}: ${message}`);
  }
}

async function auditViewport(
  context: BrowserContext,
  baseUrl: string,
  routes: readonly string[],
  label: string,
) {
  const page = await context.newPage();
  for (const path of routes) await auditRoute(page, baseUrl, path, label);
  await page.close();
}

async function main() {
  const server = await startLocalServer();
  const browser = await chromium.launch();

  try {
    const desktop = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await auditViewport(desktop, server.baseUrl, DESKTOP_ROUTES, "");
    await desktop.close();

    const mobile = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    await auditViewport(mobile, server.baseUrl, MOBILE_ROUTES, "(mobile) ");
    await mobile.close();
  } finally {
    await browser.close();
    await server.stop();
  }

  if (failures.length > 0) {
    console.error(`\nAccessibility audit found ${failures.length} issue(s).`);
    process.exit(1);
  }

  console.log(
    `Accessibility audit OK: no axe violations on ${DESKTOP_ROUTES.length + MOBILE_ROUTES.length} route views.`,
  );
}

await main();
