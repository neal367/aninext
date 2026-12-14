import "server-only";
import { checkBotId } from "botid/server";
import { headers } from "next/headers";

/**
 * Read-only Server Actions are still POST endpoints, so they run behind BotID
 * where the platform provides it. The client must list every route that can
 * invoke one (`/*` in the root layout); an unlisted route makes checkBotId
 * classify real users as bots.
 *
 * Missing verification infrastructure (local dev, non-Vercel hosts, a request
 * without the action header during the initial RSC render) fails open. Bots
 * are refused without throwing, so a blocked request never turns into a
 * production action error.
 */
export async function allowReadAction(): Promise<boolean> {
  const requestHeaders = await headers();
  if (!requestHeaders.has("next-action")) return true;

  try {
    const { isBot, isVerifiedBot } = await checkBotId();
    return !isBot || isVerifiedBot;
  } catch {
    return true;
  }
}
