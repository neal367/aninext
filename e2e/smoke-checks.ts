import { expect, test, type Page } from "@playwright/test";

type SmokeWindow = Window & { __smokeMarker?: string };

let currentRoute = "startup";

function skipCheck(reason: string) {
  const message = `[${currentRoute}] ${reason}`;
  console.log(`${message} skipped`);
  test.info().annotations.push({ type: "skipped-check", description: message });
  if (process.env["E2E_REQUIRE_LIVE_DATA"] === "1") {
    expect.soft(false, `${message} (E2E_REQUIRE_LIVE_DATA=1 makes skips fail)`).toBe(true);
  }
}

const CDN_HEADER_CASES = [
  {
    path: "/",
    expected: "public, max-age=0, s-maxage=3600, stale-while-revalidate=2592000",
  },
  {
    path: "/anime/21/one-piece",
    expected: "public, max-age=0, s-maxage=21600, stale-while-revalidate=7776000",
  },
  {
    path: "/anime/21/cast",
    expected: "public, max-age=0, s-maxage=21600, stale-while-revalidate=7776000",
  },
  {
    path: "/anime/21/calendar.ics",
    expected: "public, max-age=0, s-maxage=1800, stale-while-revalidate=2592000",
  },
  {
    path: "/character/40/monkey-d-luffy",
    expected: "public, max-age=0, s-maxage=21600, stale-while-revalidate=7776000",
  },
  {
    path: "/search",
    expected: "public, max-age=0, s-maxage=86400, stale-while-revalidate=7776000",
  },
  {
    path: "/genre/Action",
    expected: "public, max-age=0, s-maxage=86400, stale-while-revalidate=7776000",
  },
] as const;

export async function checkCdnHeaders(baseUrl: string) {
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
  expect.soft(condition, `[${currentRoute}] ${message}`).toBeTruthy();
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
    if (/Failed to load resource.*(anilist|youtube|google|gstatic)/i.test(source)) return;
    errors.push(`[${currentRoute}] console.error: ${text}`);
  });
  return errors;
}

/**
 * Force every view transition to abort as if the tab were hidden (Chromium's
 * "Document hidden" InvalidStateError). Both Next's streamed-HTML reveal
 * script and React's navigation integration attach .finally() without a
 * rejection handler, so without the early guard this leaks unhandled
 * rejections; with it, navigation still completes silently.
 */
export async function checkViewTransitionGuard(page: Page, baseUrl: string) {
  currentRoute = "view transition guard";
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.addInitScript(() => {
    const w = window as unknown as { __vtCalls?: number; __vtUnhandled?: string[] };
    w.__vtCalls = 0;
    w.__vtUnhandled = [];
    window.addEventListener("unhandledrejection", (event) => {
      const reason = event.reason as { name?: string; message?: string } | undefined;
      w.__vtUnhandled?.push(
        `${reason?.name ?? "Error"}: ${reason?.message ?? String(event.reason)}`,
      );
    });
    Document.prototype.startViewTransition = function (options?: {
      update?: () => unknown;
      types?: string[];
    }) {
      w.__vtCalls = (w.__vtCalls ?? 0) + 1;
      const abort = () =>
        new DOMException(
          "Transition was aborted because of invalid state. Document hidden",
          "InvalidStateError",
        );
      const updateDone =
        options && typeof options.update === "function"
          ? Promise.resolve().then(() => options.update!())
          : Promise.resolve();
      return {
        ready: Promise.reject(abort()),
        finished: Promise.reject(abort()),
        updateCallbackDone: updateDone,
        skipTransition() {},
        types: new Set(options?.types ?? []),
      };
    } as typeof Document.prototype.startViewTransition;
  });

  try {
    await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded", timeout: 45_000 });
    await page
      .waitForFunction(
        () => (window as unknown as { __vtCalls?: number }).__vtCalls !== 0,
        undefined,
        { timeout: 20_000 },
      )
      .catch(() => {});
    await page.waitForTimeout(500);
    const card = page.locator('main a[href^="/anime/"]').first();
    if ((await card.count()) > 0) {
      await card.click({ noWaitAfter: true }).catch(() => {});
      await page.waitForTimeout(1_000);
    }
    const state = await page.evaluate(() => {
      const w = window as unknown as { __vtCalls?: number; __vtUnhandled?: string[] };
      return { calls: w.__vtCalls ?? 0, unhandled: w.__vtUnhandled ?? [] };
    });
    check(state.calls > 0, "mocked view transitions never started (guard check is vacuous)");
    check(
      state.unhandled.length === 0,
      `unhandled view-transition rejections: ${state.unhandled.join(" | ")}`,
    );
    const transitionErrors = pageErrors.filter((message) =>
      /InvalidStateError|Transition was aborted/.test(message),
    );
    check(
      transitionErrors.length === 0,
      `view-transition page errors: ${transitionErrors.join(" | ")}`,
    );
  } finally {
  }
}

/**
 * Back/forward must return to the offset the reader left, not the top of the
 * page. A filtered collection also has to refill the pages it had loaded.
 */
export async function checkScrollRestoration(page: Page, baseUrl: string) {
  currentRoute = "scroll restoration";
  try {
    await page.goto(`${baseUrl}/character/top`, {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
    await page.waitForSelector("main#main-content", { timeout: 20_000 });
    const hydrated = await page
      .waitForFunction(() => history.scrollRestoration === "manual", undefined, {
        timeout: 20_000,
      })
      .then(() => true)
      .catch(() => false);
    check(hydrated, "root client bootstrap did not hydrate (scrollRestoration stayed auto)");
    // Keep the document tall enough to scroll even while AniList data is
    // missing, so push/POP behavior is still checked instead of skipped. Inline
    // styles on the root elements survive the client-side round trip.
    await page.evaluate(() => {
      document.documentElement.style.minHeight = "3600px";
      document.body.style.minHeight = "3600px";
    });
    await page.evaluate(() => {
      window.scrollTo({ top: 600, behavior: "instant" });
    });
    await page.waitForTimeout(400);
    const saved = await page.evaluate(() => window.scrollY);
    check(saved > 0, "could not scroll the people page for the restoration test");
    // Trigger the link's React click handler directly: Playwright's locator
    // click auto-scrolls a sticky-header link into view, which would overwrite
    // the saved offset before navigation even starts. A real pointer click on
    // the visible sticky link does not move the page.
    await page
      .getByRole("navigation", { name: "Primary navigation" })
      .getByRole("link", { name: "Community", exact: true })
      .evaluate((link) => (link as HTMLElement).click());
    await page.waitForURL((url) => url.pathname === "/activity", { timeout: 20_000 });
    await page.waitForTimeout(300);
    await page.goBack();
    await page
      .waitForURL((url) => url.pathname.startsWith("/character/top"), { timeout: 20_000 })
      .catch(() => {});
    await page
      .waitForFunction((y) => Math.abs(window.scrollY - y) <= 20, saved, { timeout: 10_000 })
      .catch(() => {});
    const restored = await page.evaluate(() => window.scrollY);
    check(
      Math.abs(restored - saved) <= 20,
      `back navigation lost scroll position: saved ${saved}, restored ${restored}`,
    );

    // Two history entries for the same URL must keep separate offsets;
    // URL-only storage would overwrite the first entry's position.
    currentRoute = "scroll restoration (same URL entries)";
    await page.goto(`${baseUrl}/character/top`, {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
    await page.waitForSelector("main#main-content", { timeout: 20_000 });
    const hydratedAgain = await page
      .waitForFunction(() => history.scrollRestoration === "manual", undefined, {
        timeout: 20_000,
      })
      .then(() => true)
      .catch(() => false);
    check(hydratedAgain, "root client bootstrap did not hydrate for the repeated-URL test");
    await page.evaluate(() => {
      document.documentElement.style.minHeight = "3600px";
      document.body.style.minHeight = "3600px";
      window.scrollTo({ top: 600, behavior: "instant" });
    });
    await page.waitForTimeout(500);
    const firstOffset = await page.evaluate(() => window.scrollY);
    await page
      .getByRole("navigation", { name: "Primary navigation" })
      .getByRole("link", { name: "Community", exact: true })
      .evaluate((link) => (link as HTMLElement).click());
    await page.waitForURL((url) => url.pathname === "/activity", { timeout: 20_000 });
    await page.waitForTimeout(400);
    await page
      .getByRole("navigation", { name: "Footer" })
      .getByRole("link", { name: "Characters", exact: true })
      .evaluate((link) => (link as HTMLElement).click());
    await page.waitForURL((url) => url.pathname === "/character/top", { timeout: 20_000 });
    await page.waitForTimeout(800);
    await page.evaluate(() => {
      window.scrollTo({ top: 1100, behavior: "instant" });
    });
    await page.waitForTimeout(500);
    const secondOffset = await page.evaluate(() => window.scrollY);
    check(
      secondOffset > firstOffset,
      `could not set distinct offsets on repeated URLs: first ${firstOffset}, second ${secondOffset}`,
    );
    await page.goBack();
    await page
      .waitForURL((url) => url.pathname === "/activity", { timeout: 20_000 })
      .catch(() => {});
    await page.waitForTimeout(300);
    await page.goBack();
    await page
      .waitForURL((url) => url.pathname === "/character/top", { timeout: 20_000 })
      .catch(() => {});
    await page
      .waitForFunction((y) => Math.abs(window.scrollY - y) <= 20, firstOffset, {
        timeout: 10_000,
      })
      .catch(() => {});
    const firstRestored = await page.evaluate(() => window.scrollY);
    check(
      Math.abs(firstRestored - firstOffset) <= 20,
      `same-URL history entry restored the wrong offset: expected ${firstOffset}, got ${firstRestored} (newer entry saved ${secondOffset})`,
    );

    currentRoute = "scroll restoration (browse)";
    await page.goto(`${baseUrl}/anime/trending`, {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
    await page.waitForSelector("main#main-content", { timeout: 20_000 });
    await page
      .waitForFunction(
        () => document.querySelectorAll("main a:has(.card-frame)").length > 0,
        undefined,
        { timeout: 45_000 },
      )
      .catch(() => {});
    await page
      .waitForFunction(() => document.querySelectorAll("main .shimmer").length === 0, undefined, {
        timeout: 20_000,
      })
      .catch(() => {});
    await page.waitForTimeout(600);
    const firstPageCards = await page.locator("main a:has(.card-frame)").count();
    if (firstPageCards === 0) {
      skipCheck("collection content unavailable");
      return;
    }
    await page.evaluate(() => {
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" });
    });
    await page.waitForTimeout(2_000);
    const loadedCards = await page.locator("main a:has(.card-frame)").count();
    const target = page.locator("main a:has(.card-frame)").nth(Math.min(3, loadedCards - 1));
    await target.evaluate((element) =>
      element.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await page.waitForTimeout(300);
    const box = await target.boundingBox();
    const browseSaved = await page.evaluate(() => window.scrollY);
    if (!box) {
      skipCheck("collection click: card was not visible");
      return;
    }
    await page.mouse.click(box.x + box.width / 2, box.y + Math.min(box.height / 2, 80));
    await page.waitForURL((url) => !url.pathname.startsWith("/anime/trending"), {
      timeout: 30_000,
    });
    await page.waitForTimeout(400);
    await page.goBack();
    await page
      .waitForURL((url) => url.pathname.startsWith("/anime/trending"), { timeout: 20_000 })
      .catch(() => {});
    await page
      .waitForFunction((y) => Math.abs(window.scrollY - y) <= 25, browseSaved, {
        timeout: 12_000,
      })
      .catch(() => {});
    const browseRestored = await page.evaluate(() => window.scrollY);
    check(
      Math.abs(browseRestored - browseSaved) <= 25,
      `collection back navigation lost scroll position: saved ${browseSaved}, restored ${browseRestored}`,
    );
    if (loadedCards > firstPageCards) {
      await page
        .waitForFunction(
          (count) => document.querySelectorAll("main a:has(.card-frame)").length >= count,
          loadedCards,
          { timeout: 10_000 },
        )
        .catch(() => {});
      const restoredCards = await page.locator("main a:has(.card-frame)").count();
      check(
        restoredCards >= loadedCards,
        `collection back navigation dropped loaded pages: had ${loadedCards} cards, restored ${restoredCards}`,
      );
    }
  } finally {
  }
}

/**
 * Hovering a card must warm the destination hero artwork, and cast/staff lists
 * must request the high-resolution portrait tier instead of `medium`.
 */
/**
 * Browse updates (infinite-scroll appends and filter applies) must not start a
 * View Transition: the named sticky header is snapshotted per transition,
 * dropping its backdrop blur for a beat, and the transition overlay can sit
 * above the open filter dialog / sticky chrome. Also verifies the applied
 * filter controls stay below the header toolbar stack.
 */
export async function checkBrowseUpdatesStable(page: Page, baseUrl: string) {
  currentRoute = "browse updates";
  try {
    await page.goto(`${baseUrl}/anime/trending`, {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
    await page.waitForSelector("main#main-content", { timeout: 20_000 });
    const hydrated = await page
      .waitForFunction(() => history.scrollRestoration === "manual", undefined, {
        timeout: 20_000,
      })
      .then(() => true)
      .catch(() => false);
    check(hydrated, "root client bootstrap did not hydrate (browse updates check)");

    // Count view transitions started by the page after this point.
    await page.evaluate(() => {
      const w = window as unknown as { __vtStarted?: number };
      const original = Document.prototype.startViewTransition;
      w.__vtStarted = 0;
      Document.prototype.startViewTransition = function (this: Document, ...args: unknown[]) {
        w.__vtStarted = (w.__vtStarted ?? 0) + 1;
        return (original as (...a: unknown[]) => unknown).apply(this, args);
      } as typeof Document.prototype.startViewTransition;
    });

    const cards = page.locator('main [role="listitem"]');
    const initialCount = await cards.count();
    if (initialCount < 25) {
      skipCheck(`browse fixtures returned ${initialCount} cards; need 25 for infinite scroll`);
    } else {
      await page.evaluate(() => {
        window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" });
      });
      const grew = await page
        .waitForFunction(
          (before) => document.querySelectorAll('main [role="listitem"]').length > before,
          initialCount,
          { timeout: 15_000 },
        )
        .then(() => true)
        .catch(() => false);
      check(grew, "infinite scroll did not append page 2");
      const transitions = await page.evaluate(
        () => (window as unknown as { __vtStarted?: number }).__vtStarted ?? 0,
      );
      check(transitions === 0, `infinite scroll started ${transitions} view transition(s)`);
    }

    // Reset counter, open the filter sheet, apply a genre, and check stacking.
    await page.evaluate(() => {
      (window as unknown as { __vtStarted?: number }).__vtStarted = 0;
      window.scrollTo({ top: 0, behavior: "instant" });
      document.documentElement.style.minHeight = "3000px";
    });
    await page
      .waitForFunction(() => !document.documentElement.dataset["headerHidden"], undefined, {
        timeout: 5_000,
      })
      .catch(() => {});
    const filterTrigger = page.getByRole("button", { name: /^Filters/ });
    await filterTrigger.click();
    const sheet = page.locator('dialog[data-slot="sheet-content"][open]');
    await sheet.waitFor({ state: "visible", timeout: 10_000 });
    const searchInput = sheet.getByRole("searchbox", { name: "Find a filter or tag" });
    await searchInput.waitFor({ state: "visible", timeout: 10_000 });
    await searchInput.fill("Action");
    const actionOption = sheet.getByRole("button", { name: "Action", exact: true }).first();
    await actionOption.click();
    await page.waitForURL(/genre=action/, { timeout: 10_000 }).catch(() => {});
    check(/genre=action/.test(page.url()), "selecting a filter did not update the URL");
    await sheet.getByRole("button", { name: "Show results" }).click();
    await sheet.waitFor({ state: "hidden", timeout: 10_000 });
    const filtersTransitions = await page.evaluate(
      () => (window as unknown as { __vtStarted?: number }).__vtStarted ?? 0,
    );
    check(
      filtersTransitions === 0,
      `applying a filter started ${filtersTransitions} view transition(s)`,
    );

    const activeFilters = page.getByRole("region", { name: "Active filters" });
    await activeFilters.waitFor({ state: "visible", timeout: 10_000 });
    const stacking = await page.evaluate(() => {
      const header = document.querySelector("header");
      const toolbar = document.querySelector("main .sticky.top-14");
      const active = document.querySelector('[role="region"][aria-label="Active filters"]');
      if (!header || !toolbar || !active) return null;
      const headerRect = header.getBoundingClientRect();
      const toolbarRect = toolbar.getBoundingClientRect();
      const activeRect = active.getBoundingClientRect();
      return {
        headerBottom: headerRect.bottom,
        toolbarTop: toolbarRect.top,
        toolbarBottom: toolbarRect.bottom,
        activeTop: activeRect.top,
        activeZ: Number(getComputedStyle(active).zIndex || 0),
        toolbarZ: Number(getComputedStyle(toolbar).zIndex || 0),
        headerZ: Number(getComputedStyle(header).zIndex || 0),
        headerBackdrop: getComputedStyle(header).backdropFilter,
      };
    });
    check(stacking !== null, "missing header/toolbar/active-filters elements after apply");
    if (stacking) {
      check(
        stacking.toolbarTop >= stacking.headerBottom - 1,
        `toolbar overlaps header after filter apply (${stacking.toolbarTop} < ${stacking.headerBottom})`,
      );
      check(
        stacking.activeTop >= stacking.toolbarBottom - 1,
        `active filters overlap toolbar after apply (${stacking.activeTop} < ${stacking.toolbarBottom})`,
      );
      check(
        stacking.headerZ > stacking.toolbarZ && stacking.toolbarZ > stacking.activeZ,
        `z-index order broke (header ${stacking.headerZ}, toolbar ${stacking.toolbarZ}, active ${stacking.activeZ})`,
      );
      check(
        stacking.headerBackdrop !== "none",
        `header blur lost after applying filters: ${stacking.headerBackdrop}`,
      );
    }
  } finally {
  }
}

/**
 * The sticky site header slides away on downward scroll and returns on upward
 * scroll (or near the top), while header-anchored toolbars follow it.
 */
export async function checkHeaderVisibility(page: Page, baseUrl: string) {
  currentRoute = "header visibility";
  try {
    await page.goto(`${baseUrl}/character/top`, {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
    await page.waitForSelector("main#main-content", { timeout: 20_000 });
    const hydrated = await page
      .waitForFunction(() => history.scrollRestoration === "manual", undefined, {
        timeout: 20_000,
      })
      .then(() => true)
      .catch(() => false);
    check(hydrated, "root client bootstrap did not hydrate (header visibility check)");
    await page.evaluate(() => {
      document.documentElement.style.minHeight = "4000px";
      document.body.style.minHeight = "4000px";
      window.scrollTo({ top: 800, behavior: "instant" });
    });
    const hidden = await page
      .waitForFunction(
        () => document.documentElement.dataset["headerHidden"] === "true",
        undefined,
        {
          timeout: 5_000,
        },
      )
      .then(() => true)
      .catch(() => false);
    check(hidden, "header did not hide after scrolling down");
    await page.waitForTimeout(360);
    const hiddenStyle = await page.evaluate(() => {
      const header = document.querySelector("header.site-header");
      if (!header) return null;
      const style = getComputedStyle(header);
      return { opacity: style.opacity, transform: style.transform };
    });
    check(
      hiddenStyle !== null && Number(hiddenStyle.opacity) < 0.05,
      `header did not slide out while hidden: ${JSON.stringify(hiddenStyle)}`,
    );
    await page.evaluate(() => window.scrollTo({ top: 500, behavior: "instant" }));
    const revealed = await page
      .waitForFunction(() => !document.documentElement.dataset["headerHidden"], undefined, {
        timeout: 5_000,
      })
      .then(() => true)
      .catch(() => false);
    check(revealed, "header did not return after scrolling up");
    await page.waitForTimeout(360);
    const shownStyle = await page.evaluate(() => {
      const header = document.querySelector("header.site-header");
      if (!header) return null;
      const style = getComputedStyle(header);
      return { opacity: style.opacity, transform: style.transform };
    });
    check(
      shownStyle !== null && Number(shownStyle.opacity) > 0.95,
      `header did not show again on upward scroll: ${JSON.stringify(shownStyle)}`,
    );
  } finally {
  }
}

export async function checkImages(page: Page, baseUrl: string) {
  currentRoute = "image intent preload";
  try {
    currentRoute = "image intent preload (synthetic)";
    await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded", timeout: 45_000 });
    await page.waitForSelector("main#main-content", { timeout: 20_000 });
    const hydrated = await page
      .waitForFunction(() => history.scrollRestoration === "manual", undefined, {
        timeout: 20_000,
      })
      .then(() => true)
      .catch(() => false);
    check(hydrated, "root client bootstrap did not hydrate for the preload test");
    await page.waitForTimeout(250);
    const hoverUrl = `${baseUrl}/opengraph-image?e2e-hover=${Date.now()}`;
    const pressUrl = `${baseUrl}/opengraph-image?e2e-press=${Date.now()}`;
    await page.evaluate(
      ({ hoverUrl, pressUrl }) => {
        const link = document.createElement("a");
        link.id = "e2e-preload-link";
        link.href = "#e2e-preload";
        link.setAttribute("data-preload-images", hoverUrl);
        link.setAttribute("data-preload-images-on-press", pressUrl);
        link.style.cssText =
          "position:fixed;left:8px;top:8px;z-index:9999;padding:8px;background:#000;color:#fff";
        link.textContent = "preload target";
        document.body.append(link);
      },
      { hoverUrl, pressUrl },
    );
    await page.locator("#e2e-preload-link").hover();
    await page.waitForTimeout(500);
    const afterHover = await page.evaluate(
      ({ hoverUrl, pressUrl }) => {
        const hrefs = new Set(
          Array.from(document.querySelectorAll('link[rel="preload"][as="image"]')).map(
            (element) => element.getAttribute("href") ?? "",
          ),
        );
        return { hover: hrefs.has(hoverUrl), press: hrefs.has(pressUrl) };
      },
      { hoverUrl, pressUrl },
    );
    check(afterHover.hover, "hovering a link did not preload its morph cover");
    check(!afterHover.press, "hovering a link preloaded the press-only banner too");
    await page.evaluate(() => {
      document
        .querySelector("#e2e-preload-link")
        ?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "mouse" }));
    });
    await page.waitForTimeout(200);
    const pressWarmed = await page.evaluate((pressUrl) => {
      const hrefs = new Set(
        Array.from(document.querySelectorAll('link[rel="preload"][as="image"]')).map(
          (element) => element.getAttribute("href") ?? "",
        ),
      );
      return hrefs.has(pressUrl);
    }, pressUrl);
    check(pressWarmed, "pointerdown did not preload the press-only banner");
    await page.evaluate(() => document.querySelector("#e2e-preload-link")?.remove());

    currentRoute = "image intent preload";
    await page.goto(`${baseUrl}/anime/trending`, {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
    await page.waitForSelector("main#main-content", { timeout: 20_000 });
    await page
      .waitForFunction(
        () => document.querySelectorAll("main a[data-preload-images]").length > 0,
        undefined,
        { timeout: 45_000 },
      )
      .catch(() => {});
    await page.waitForTimeout(600);
    const candidate = await page.locator("main a[data-preload-images]").evaluateAll((links) => {
      const existing = new Set(
        Array.from(document.querySelectorAll('link[rel="preload"][as="image"]')).map(
          (element) => element.getAttribute("href") ?? "",
        ),
      );
      return (
        links
          .map((element, index) => ({
            index,
            urls: (element.getAttribute("data-preload-images") ?? "").split(/\s+/).filter(Boolean),
          }))
          .find(({ urls }) => urls.some((url) => !existing.has(url))) ?? null
      );
    });
    if (!candidate) {
      skipCheck("no un-warmed card link rendered");
    } else {
      await page.locator("main a[data-preload-images]").nth(candidate.index).hover();
      await page
        .waitForFunction(
          (urls) => {
            const hrefs = new Set(
              Array.from(document.querySelectorAll('link[rel="preload"][as="image"]')).map(
                (element) => element.getAttribute("href") ?? "",
              ),
            );
            return urls.every((url) => hrefs.has(url));
          },
          candidate.urls,
          { timeout: 3_000 },
        )
        .catch(() => {});
      const warmed = await page.evaluate((urls) => {
        const hrefs = new Set(
          Array.from(document.querySelectorAll('link[rel="preload"][as="image"]')).map(
            (element) => element.getAttribute("href") ?? "",
          ),
        );
        return urls.every((url) => hrefs.has(url));
      }, candidate.urls);
      check(warmed, `hovering a card did not preload its hero artwork: ${candidate.urls[0]}`);
    }

    currentRoute = "people image resolution";
    await page.goto(`${baseUrl}/character/top`, {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
    await page.waitForSelector("main#main-content", { timeout: 20_000 });
    await page
      .waitForFunction(
        () => document.querySelectorAll('main img[src*="/character/"]').length > 0,
        undefined,
        { timeout: 45_000 },
      )
      .catch(() => {});
    await page.waitForTimeout(500);
    const peopleImages = await page
      .locator('main img[src*="/character/"], main img[src*="/staff/"]')
      .evaluateAll((images) =>
        images.map((image) => ({
          src: image.getAttribute("src") ?? "",
          alt: image.getAttribute("alt") ?? "",
        })),
      );
    if (peopleImages.length === 0) {
      skipCheck("cast not rendered");
    } else {
      const medium = peopleImages.filter((image) => image.src.includes("/medium/"));
      check(
        medium.length === 0,
        `character/staff images still request the medium tier: ${medium
          .map((image) => image.alt)
          .slice(0, 3)
          .join(", ")}`,
      );
    }
  } finally {
  }
}

export async function checkDesktopFlow(page: Page, baseUrl: string): Promise<void> {
  const errors = collectPageErrors(page);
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
    const response = await page.goto(`${baseUrl}${path}`, {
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
  await page.goto(`${baseUrl}/anime/trending`, {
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
  check(marker === "alive", "collection switch reloaded the document instead of client navigation");

  currentRoute = "command palette";
  await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded", timeout: 45_000 });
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
  await page.goto(`${baseUrl}/airing/${today}`, {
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
    skipCheck("airing source unavailable");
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
      await page.waitForURL(`**${nextDayHref}`, { timeout: 15_000 }).catch(() => {});
      const dayUpdated = page
        .waitForFunction(
          (href) => document.querySelector('a[aria-current="date"]')?.getAttribute("href") === href,
          nextDayHref,
          { timeout: 20_000 },
        )
        .then(() => "ready" as const)
        .catch(() => "timeout" as const);
      const dayFailed = airingUnavailable
        .waitFor({ state: "visible", timeout: 20_000 })
        .then(() => "unavailable" as const)
        .catch(() => "timeout" as const);
      const dayOutcome = await Promise.race([dayUpdated, dayFailed]);
      if (dayOutcome === "unavailable") {
        skipCheck("airing source unavailable after switch");
      } else {
        check(dayOutcome === "ready", "airing day selection did not update after switching");
      }
    }
  }
  expect.soft(errors, "desktop page errors").toEqual([]);
}

export async function checkMobileFlow(page: Page, baseUrl: string): Promise<void> {
  const errors = collectPageErrors(page);
  currentRoute = "mobile filter drawer";
  await page.goto(`${baseUrl}/anime/trending`, {
    waitUntil: "domcontentloaded",
    timeout: 45_000,
  });
  const filterTrigger = page.getByRole("button", { name: /^Filters/ });
  await filterTrigger.waitFor({ state: "visible", timeout: 15_000 });
  await filterTrigger.focus();
  await page.keyboard.press("Enter");
  const sheet = page.locator('dialog[data-slot="sheet-content"][open]');
  await sheet.waitFor({ state: "visible", timeout: 10_000 });
  await sheet
    .getByRole("heading", { name: "Essentials", exact: true })
    .waitFor({ state: "visible", timeout: 10_000 });
  const box = await sheet.boundingBox();
  check(
    box !== null && Math.abs(box.width - 390) <= 1,
    `drawer is not full width (${box?.width ?? "null"})`,
  );
  check(
    box !== null && Math.abs(box.height - 844) <= 1,
    `drawer is not full height (${box?.height ?? "null"})`,
  );
  const showResults = page.getByRole("button", { name: "Show results" });
  const footerBox = await showResults.boundingBox();
  check(
    footerBox !== null && footerBox.y + footerBox.height <= 844,
    "pinned footer is outside the mobile viewport",
  );
  // Keyboard focus must stay inside the modal drawer.
  for (let index = 0; index < 6; index += 1) {
    await page.keyboard.press("Tab");
  }
  const focusInside = await page.evaluate(
    () => document.activeElement?.closest('dialog[data-slot="sheet-content"]') !== null,
  );
  check(focusInside, "keyboard focus escaped the mobile filter drawer");
  await page.keyboard.press("Escape");
  await sheet.waitFor({ state: "hidden", timeout: 10_000 });
  const focusReturned = await page.evaluate(
    () => document.activeElement?.textContent?.includes("Filters") ?? false,
  );
  check(focusReturned, "focus did not return to the Filters trigger after closing the drawer");
  expect.soft(errors, "mobile page errors").toEqual([]);
}
