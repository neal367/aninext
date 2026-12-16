import "server-only";
import { checkBotId } from "botid/server";
import { headers } from "next/headers";

import { logMetric } from "@/lib/metrics";

/**
 * Read-only Server Actions are still POST endpoints, so they run behind BotID
 * where the platform provides it. The client must list every route that can
 * invoke one (`/*` in the root layout); an unlisted route makes checkBotId
 * classify real users as bots.
 *
 * A request without the action header during the initial RSC render is not a
 * Server Action call and passes. Outside Vercel (local dev, non-Vercel hosts),
 * missing verification infrastructure fails open so the actions still work;
 * a self-hosted deployment needs the equivalent proxy rate limit documented
 * in OPERATIONS.md. On Vercel, a verification failure fails closed: an outage
 * of the BotID check must not silently open every POST action to bots. Bots
 * are refused without throwing, so a blocked request renders empty results
 * rather than a production action error.
 */
export async function allowReadAction(): Promise<boolean> {
  const requestHeaders = await headers();
  if (!requestHeaders.has("next-action")) return true;

  try {
    const { isBot, isVerifiedBot } = await checkBotId();
    return !isBot || isVerifiedBot;
  } catch (error) {
    if (process.env["VERCEL"] === "1") {
      logMetric(
        "read_action.verification_failed",
        { message: error instanceof Error ? error.message : String(error) },
        "warn",
      );
      return false;
    }
    return true;
  }
}
