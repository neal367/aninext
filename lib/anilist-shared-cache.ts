import "server-only";
import { getCache } from "@vercel/functions";

import { createLastGoodStore } from "./anilist-last-good";

const LAST_GOOD_TTL_SECONDS = 24 * 60 * 60;

// `process.env.VERCEL` is read by its static name so Next can tell this file's
// Vercel-only cache dependency apart from arbitrary runtime environment reads.
const VERCEL_RUNTIME = process.env["VERCEL"] === "1";

/**
 * Shared last-good AniList payloads on Vercel Runtime Cache.
 *
 * Outside Vercel (local dev, tests, self-hosted builds without a configured
 * runtime cache) the store is disabled and lib/anilist.ts relies on its
 * process-local fallback. On Vercel, a cold instance or new deploy can read a
 * previous instance's successful response when the origin times out.
 */
const sharedStore = createLastGoodStore(
  VERCEL_RUNTIME ? getCache({ namespace: "aninext-anilist-last-good" }) : null,
  LAST_GOOD_TTL_SECONDS,
);

export const readSharedLastGood = sharedStore.read;
export const rememberSharedLastGood = sharedStore.remember;
