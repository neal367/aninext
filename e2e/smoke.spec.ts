import { test } from "./fixtures";
import {
  checkBrowseUpdatesStable,
  checkCdnHeaders,
  checkDesktopFlow,
  checkHeaderVisibility,
  checkImages,
  checkMobileFlow,
  checkScrollRestoration,
  checkViewTransitionGuard,
} from "./smoke-checks";

// The multi-route client navigation flow and full-page WCAG audits routinely
// run past Playwright's 30s default; give the shared local server headroom.
test.describe.configure({ timeout: 120_000 });

test("view transition guard @desktop", async ({ page, smokeBaseUrl }) => {
  await checkViewTransitionGuard(page, smokeBaseUrl);
});

test("scroll restoration @desktop", async ({ page, smokeBaseUrl }) => {
  await checkScrollRestoration(page, smokeBaseUrl);
});

test("header visibility @desktop", async ({ page, smokeBaseUrl }) => {
  await checkHeaderVisibility(page, smokeBaseUrl);
});

test("browse updates remain stable @desktop", async ({ page, smokeBaseUrl }) => {
  await checkBrowseUpdatesStable(page, smokeBaseUrl);
});

test("image intent preloading @desktop", async ({ page, smokeBaseUrl }) => {
  await checkImages(page, smokeBaseUrl);
});

test("routes, client navigation, palette, and airing days @desktop", async ({
  page,
  smokeBaseUrl,
}) => {
  await checkDesktopFlow(page, smokeBaseUrl);
});

test("mobile filter drawer @mobile", async ({ page, smokeBaseUrl }) => {
  await checkMobileFlow(page, smokeBaseUrl);
});

test("CDN cache headers @desktop", async ({ smokeBaseUrl }) => {
  await checkCdnHeaders(smokeBaseUrl);
});
