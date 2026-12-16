import { sourceErrorInfo, type SourceErrorInfo } from "./source-error";

/**
 * HTTP response for an iCalendar feed whose upstream read failed.
 * Returns null for unexpected bugs so route handlers can rethrow them.
 */
export function calendarErrorResponse(error: unknown): Response | null {
  const info = sourceErrorInfo(error);
  if (!info) return null;
  return calendarUnavailableResponse(info);
}

export function calendarUnavailableResponse(info: SourceErrorInfo): Response {
  const requested = info.retryAfterSeconds ?? 30;
  const retryAfter = Math.max(1, Math.min(Math.ceil(requested), 3600));
  return new Response("Calendar is temporarily unavailable", {
    status: 503,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Retry-After": String(retryAfter),
      "Cache-Control": "no-store",
    },
  });
}
