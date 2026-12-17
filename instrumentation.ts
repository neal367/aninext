import { registerOTel } from "@vercel/otel";

import { runInBackground } from "./lib/background";
import { env } from "./lib/env";
import { logMetric } from "./lib/metrics";

import type { Instrumentation } from "next";

/**
 * Registers the OpenTelemetry SDK for Vercel Tracing (framework spans, fetch
 * spans, and the custom AniList scheduler spans in lib/anilist-tracing.ts).
 * Without a configured exporter/integration the SDK still follows Vercel's
 * default local no-export behaviour.
 */
export function register(): void {
  registerOTel({ serviceName: "aninext" });
}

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

  logMetric("request.error", payload, "error");

  // Optional webhook so production errors can reach an external collector
  // without adding a client bundle or an SDK. Unset means console-only.
  const reportUrl = env.errorReportUrl;
  if (reportUrl) {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (env.errorReportToken) {
      headers["authorization"] = `Bearer ${env.errorReportToken}`;
    }
    const report = fetch(reportUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5_000),
    });
    runInBackground(report, (reportError) => {
      logMetric(
        "request.error.report_failed",
        { message: reportError instanceof Error ? reportError.message : String(reportError) },
        "error",
      );
    });
  }
};
