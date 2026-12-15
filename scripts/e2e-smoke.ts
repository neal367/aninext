import { chromium, type Page } from "playwright";

import { startLocalServer } from "./local-server";

type SmokeWindow = Window & { __smokeMarker?: string };

const failures: string[] = [];
let currentRoute = "startup";

const CDN_HEADER_CASES = [
  {
    path: "/",
    expected: "public, max-age=0, s-maxage=21600, stale-while-revalidate=2592000",
  },
  {
    path: "/anime/21/one-piece",
    expected: "public, max-age=0, s-maxage=86400, stale-while-revalidate=7776000",
  },
  {
    path: "/anime/21/cast",
    expected: "public, max-age=0, s-maxage=86400, stale-while-revalidate=7776000",
  },
  {
    path: "/character/40/monkey-d-luffy",
    expected: "public, max-age=0, s-maxage=86400, stale-while-revalidate=7776000",
  },
  {
    path: "/search",
    expected: "public, max-age=0, s-maxage=604800, stale-while-revalidate=7776000",
  },
  {
    path: "/genre/Action",
    expected: "public, max-age=0, s-maxage=604800, stale-while-revalidate=7776000",
  },
] as const;

async function checkCdnHeaders(baseUrl: string) {
  currentRoute = "cdn headers";
  for (const { path, expected } of CDN_HEADER_CASES) {
    const response = await fetch(`${baseUrl}${path}`);
    await response.body?.cancel();
    check(response.ok, `${path}: expected 2xx, got ${response.status}`);
    const actual = response.headers.get("vercel-cdn-cache-control");
    check(actual === expected, `${path}: expected "${expected}", got "${actual}"`);
  }
}

function check(condition: boolean, message: string) {
  if (!condition) failures.push(`[${currentRoute}] ${message}`);
}

function collectPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => {
    errors.push(`[${currentRoute}] pageerror: ${error.message}`);
  });
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    const source = `${text} ${message.location().url ?? ""}`;
    // Local `next start` has no Vercel analytics routes, and failed external
    // artwork requests are environment noise rather than app errors.
    if (/_vercel\/(?:insights|speed-insights)/i.test(source)) return;
    if (/Failed to load resource.*(anilist|youtube|google)/i.test(source)) return;
    errors.push(`[${currentRoute}] console.error: ${text}`);
  });
  return errors;
}

async function main() {
  const server = await startLocalServer();
  const browser = await chromium.launch();
  const errors: string[] = [];

  try {
    const desktop = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    // Keep the main flow exceptions reported alongside collected page errors.
    const page = await desktop.newPage();
    errors.push(...collectPageErrors(page));

    const today = new Date().toISOString().slice(0, 10);
    const routes = [
      "/",
      "/anime/trending",
      "/manga/newest",
      "/manga/trending",
      "/manga/105778",
      `/airing/${today}`,
      "/anime/21",
      "/anime/21/one-piece",
      "/search?q=luffy&type=anime",
      "/reviews",
      "/genre/Action",
    ];
    for (const path of routes) {
      currentRoute = path;
      const response = await page.goto(`${server.baseUrl}${path}`, {
        waitUntil: "domcontentloaded",
        timeout: 45_000,
      });
      check(response?.status() === 200, `expected 200, got ${response?.status()}`);
      await page.waitForSelector("main#main-content", { timeout: 15_000 });
      await page.waitForTimeout(500);
      const skipLink = await page.locator("a", { hasText: "Skip to content" }).count();
      check(skipLink > 0, "missing skip link");
    }

    currentRoute = "client navigation";
    await page.goto(`${server.baseUrl}/anime/trending`, {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
    await page.waitForSelector("h1");
    await page.evaluate(() => {
      (window as unknown as SmokeWindow).__smokeMarker = "alive";
    });
    await page
      .getByRole("navigation", { name: "Anime collections" })
      .getByRole("link", { name: "Top 100", exact: true })
      .click();
    await page.waitForURL("**/anime/top100", { timeout: 15_000 });
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent?.includes("Top 100") ?? false,
      undefined,
      { timeout: 15_000 },
    );
    const marker = await page.evaluate(() => (window as unknown as SmokeWindow).__smokeMarker);
    check(
      marker === "alive",
      "collection switch reloaded the document instead of client navigation",
    );

    currentRoute = "command palette";
    await page.goto(`${server.baseUrl}/`, { waitUntil: "domcontentloaded", timeout: 45_000 });
    await page.waitForFunction(
      () => {
        const button = document.querySelector("button[aria-keyshortcuts]");
        return (
          button !== null &&
          Object.keys(button).some(
            (key) => key.startsWith("__reactFiber$") || key.startsWith("__reactProps$"),
          )
        );
      },
      undefined,
      { timeout: 15_000 },
    );
    await page.keyboard.press("Control+k");
    const palette = page.locator('[data-slot="dialog-content"]');
    await palette.waitFor({ state: "visible", timeout: 15_000 });
    const focusedSlot = await page.evaluate(
      () => (document.activeElement as HTMLElement | null)?.getAttribute("data-slot") ?? null,
    );
    check(focusedSlot === "command-input", `palette did not focus its input (got ${focusedSlot})`);
    await page.keyboard.press("Escape");
    await palette.waitFor({ state: "hidden", timeout: 10_000 });

    currentRoute = "slash shortcut";
    await page.keyboard.press("/");
    await palette.waitFor({ state: "visible", timeout: 15_000 });
    const inputValue = await page.locator('[data-slot="command-input"]').inputValue();
    check(inputValue === "", `"/" shortcut typed into the palette input (got "${inputValue}")`);
    await page.keyboard.press("Escape");
    await palette.waitFor({ state: "hidden", timeout: 10_000 });

    currentRoute = "airing day navigation";
    await page.goto(`${server.baseUrl}/airing/${today}`, {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
    await page.waitForSelector("main#main-content", { timeout: 15_000 });
    const dayNav = page.getByRole("navigation", { name: "Airing days" });
    const airingUnavailable = page.getByText("Airing schedule failed to load");
    // AniList's airing query can be slow enough to hit the source timeout; the
    // route then shows its typed error panel. Skip this interaction for that
    // upstream condition instead of reporting a navigation failure.
    const airingOutcome = await Promise.race([
      dayNav
        .waitFor({ state: "visible", timeout: 30_000 })
        .then(() => "ready" as const)
        .catch(() => "timeout" as const),
      airingUnavailable
        .waitFor({ state: "visible", timeout: 30_000 })
        .then(() => "unavailable" as const)
        .catch(() => "timeout" as const),
    ]);
    if (airingOutcome === "unavailable") {
      console.log("[airing day navigation] skipped: airing source unavailable");
    } else {
      check(airingOutcome === "ready", "airing day rail did not render");
    }
    if (airingOutcome === "ready") {
      const selectedDay = dayNav.locator('a[aria-current="date"]');
      await selectedDay.waitFor({ state: "visible", timeout: 30_000 });
      const selectedHref = await selectedDay.getAttribute("href");
      const dayHrefs = await dayNav
        .locator("a")
        .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
      const selectedIndex = selectedHref === null ? -1 : dayHrefs.indexOf(selectedHref);
      const nextDayHref = selectedIndex >= 0 ? dayHrefs[selectedIndex + 1] : undefined;
      check(nextDayHref !== undefined, "could not find the next airing day link");
      if (nextDayHref) {
        await dayNav.locator(`a[href="${nextDayHref}"]`).click();
        await page.waitForURL(`**${nextDayHref}`, { timeout: 15_000 });
        await page.waitForFunction(
          (href) => document.querySelector('a[aria-current="date"]')?.getAttribute("href") === href,
          nextDayHref,
          { timeout: 15_000 },
        );
      }
    }
    await desktop.close();

    const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mobilePage = await mobile.newPage();
    errors.push(...collectPageErrors(mobilePage));
    currentRoute = "mobile filter drawer";
    await mobilePage.goto(`${server.baseUrl}/anime/trending`, {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
    const filterTrigger = mobilePage.getByRole("button", { name: /^Filters/ });
    await filterTrigger.waitFor({ state: "visible", timeout: 15_000 });
    await filterTrigger.focus();
    await mobilePage.keyboard.press("Enter");
    const sheet = mobilePage.locator('dialog[data-slot="sheet-content"][open]');
    await sheet.waitFor({ state: "visible", timeout: 10_000 });
    const box = await sheet.boundingBox();
    check(
      box !== null && Math.abs(box.width - 390) <= 1,
      `drawer is not full width (${box?.width ?? "null"})`,
    );
    check(
      box !== null && Math.abs(box.height - 844) <= 1,
      `drawer is not full height (${box?.height ?? "null"})`,
    );
    const showResults = mobilePage.getByRole("button", { name: "Show results" });
    const footerBox = await showResults.boundingBox();
    check(
      footerBox !== null && footerBox.y + footerBox.height <= 844,
      "pinned footer is outside the mobile viewport",
    );
    // Keyboard focus must stay inside the modal drawer.
    for (let index = 0; index < 6; index += 1) {
      await mobilePage.keyboard.press("Tab");
    }
    const focusInside = await mobilePage.evaluate(
      () => document.activeElement?.closest('dialog[data-slot="sheet-content"]') !== null,
    );
    check(focusInside, "keyboard focus escaped the mobile filter drawer");
    await mobilePage.keyboard.press("Escape");
    await sheet.waitFor({ state: "hidden", timeout: 10_000 });
    const focusReturned = await mobilePage.evaluate(
      () => document.activeElement?.textContent?.includes("Filters") ?? false,
    );
    check(focusReturned, "focus did not return to the Filters trigger after closing the drawer");
    await mobile.close();
    await checkCdnHeaders(server.baseUrl);
  } catch (error) {
    failures.push(
      `[${currentRoute}] unexpected failure: ${error instanceof Error ? error.message : String(error)}`,
    );
  } finally {
    await browser.close();
    await server.stop();
  }

  for (const error of errors) failures.push(error);

  if (failures.length > 0) {
    console.error(`E2E smoke failed (${failures.length}):\n`);
    for (const failure of failures) console.error(`  ${failure}`);
    process.exit(1);
  }

  console.log(
    "E2E smoke OK: hydration, client navigation, command palette, and mobile filter drawer.",
  );
}

await main();
