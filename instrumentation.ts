import type { Instrumentation } from "next";

/**
 * Server-error report.
 *
 * Everything the app renders already degrades gracefully (SourceErrorPanel), so
 * a production failure previously left no trace beyond a generic digest in the
 * HTML. Vercel captures `console.error`, so one structured line per captured
 * error is enough to make rate-limit storms and outages visible in the logs
 * without a third-party SDK.
 *
 * AniList details are read structurally rather than with `instanceof`: a
 * Server Component error is processed by React before it gets here, and the
 * server bundle can hold more than one copy of lib/anilist-errors.
 */
export const onRequestError: Instrumentation.onRequestError = (err, request, context) => {
  const error = typeof err === "object" && err !== null ? (err as Record<string, unknown>) : {};
  const message = err instanceof Error ? err.message : String(err);

  const payload = {
    message,
    name: typeof error["name"] === "string" ? error["name"] : undefined,
    digest: typeof error["digest"] === "string" ? error["digest"] : undefined,
    anilistKind: typeof error["kind"] === "string" ? error["kind"] : undefined,
    retryAfterSeconds:
      typeof error["retryAfterSeconds"] === "number" ? error["retryAfterSeconds"] : undefined,
    status: typeof error["status"] === "number" ? error["status"] : undefined,
    path: request.path,
    method: request.method,
    routerKind: context.routerKind,
    routePath: context.routePath,
    routeType: context.routeType,
    renderSource: context.renderSource,
    revalidateReason: context.revalidateReason,
  };

  console.error("[request-error]", JSON.stringify(payload));

  // Optional webhook so production errors can reach an external collector
  // without adding a client bundle or an SDK. Unset means console-only.
  const reportUrl = process.env["ERROR_REPORT_URL"];
  if (reportUrl) {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (process.env["ERROR_REPORT_TOKEN"]) {
      headers["authorization"] = `Bearer ${process.env["ERROR_REPORT_TOKEN"]}`;
    }
    void fetch(reportUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    }).catch((reportError: unknown) => {
      console.error("[request-error] report failed", reportError);
    });
  }
};
