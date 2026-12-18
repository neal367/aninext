import "server-only";
import { AniListError } from "./anilist-errors";
import { getAniListState, trackOriginEvent } from "./anilist-runtime";
import { readSharedLastGood } from "./anilist-shared-cache";

// Last successful payload per query/variables. This is a process-local safety
// net, not a freshness contract: it is read only when a later origin attempt
// fails transiently, and only for a day. Next's remote cache remains the
// primary cache; the Runtime Cache mirror in anilist-shared-cache.ts gives a
// cold instance or new deploy the same fallback when Vercel provides it.
const STALE_RESPONSE_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const STALE_RESPONSE_LIMIT = 64;

export function rememberSuccessfulResponse(key: string, data: unknown) {
  const state = getAniListState();
  // Re-insert so the map order stays least-recently-SUCCEEDED first.
  state.staleResponses.delete(key);
  state.staleResponses.set(key, { data, storedAt: Date.now() });
  while (state.staleResponses.size > STALE_RESPONSE_LIMIT) {
    const oldest = state.staleResponses.keys().next().value;
    if (oldest === undefined) break;
    state.staleResponses.delete(oldest);
  }
}

function canServeStale(error: unknown): boolean {
  if (!(error instanceof AniListError)) return false;
  // A wrong query or a missing id will fail identically every time; stale data
  // cannot make it correct. Unknown errors are bugs, not transient failures.
  if (error.kind === "graphql") return false;
  if (error.kind === "network" && error.status === 404) return false;
  return true;
}

function staleResponse(key: string): unknown | undefined {
  const state = getAniListState();
  const entry = state.staleResponses.get(key);
  if (!entry) return undefined;
  if (Date.now() - entry.storedAt > STALE_RESPONSE_MAX_AGE_MS) {
    state.staleResponses.delete(key);
    return undefined;
  }
  return entry.data;
}

/**
 * Resolve a transient failure from the process map first, then the shared
 * Runtime Cache mirror. A GraphQL error is a code/data bug and never falls
 * back; a missing shared entry leaves the original failure to the caller.
 */
export async function recoverStaleResponse(
  key: string,
  error: unknown,
  operation: string,
): Promise<unknown | undefined> {
  if (!canServeStale(error)) return undefined;

  const local = staleResponse(key);
  if (local !== undefined) {
    trackOriginEvent("staleHit", operation);
    return local;
  }

  const shared = await readSharedLastGood(key);
  if (shared === undefined) return undefined;
  trackOriginEvent("staleHit", operation);
  return shared;
}
