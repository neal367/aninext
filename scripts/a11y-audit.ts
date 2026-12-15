import AxeBuilder from "@axe-core/playwright";
import { chromium } from "playwright";

import { startLocalServer } from "./local-server";

const failures: string[] = [];

async function main() {
  const server = await startLocalServer();
  const browser = await chromium.launch();

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    const today = new Date().toISOString().slice(0, 10);
    const routes = ["/", "/anime/trending", "/anime/21", `/airing/${today}`];

    for (const path of routes) {
      const response = await page.goto(`${server.baseUrl}${path}`, {
        waitUntil: "domcontentloaded",
        timeout: 45_000,
      });
      if (response?.status() !== 200) {
        failures.push(`${path}: expected 200, got ${response?.status()}`);
        continue;
      }
      await page.waitForSelector("main#main-content", { timeout: 15_000 });
      await page.waitForTimeout(500);

      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();

      for (const violation of results.violations) {
        const sampleTargets = violation.nodes
          .slice(0, 3)
          .map((node) => node.target.join(" "))
          .join(" | ");
        const line = `${path} [${violation.impact ?? "unknown"}] ${violation.id}: ${violation.help} (${violation.nodes.length} node(s)) — ${sampleTargets}`;
        failures.push(line);
        console.error(`A11Y ${line}`);
        for (const node of violation.nodes.slice(0, 3)) {
          console.error(`    html: ${node.html.slice(0, 240)}`);
          if (node.failureSummary)
            console.error(`    why: ${node.failureSummary.replace(/\n/g, " ")}`);
        }
      }
      console.log(`${path}: ${results.violations.length} axe violation(s)`);
    }
  } finally {
    await browser.close();
    await server.stop();
  }

  if (failures.length > 0) {
    console.error(`\nAccessibility audit found ${failures.length} issue(s).`);
    process.exit(1);
  }

  console.log("Accessibility audit OK: no axe violations on core routes.");
}

await main();
