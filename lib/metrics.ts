/**
 * Structured, log-based application metrics.
 *
 * Vercel captures `console.info/warn/error` in runtime logs, so one JSON line
 * per sampled window/event gives production visibility without an observability
 * SDK or client bundle. `formatMetric` and `emitMetric` are kept pure/testable
 * (the sink and environment are injectable); test runs stay quiet so assertion
 * output is not polluted by metrics.
 */
export type MetricLevel = "info" | "warn" | "error";

export type MetricSink = Pick<Console, "debug" | "info" | "warn" | "error">;

export function formatMetric(event: string, fields: Record<string, unknown>): string {
  return JSON.stringify({ event, ...fields });
}

export function emitMetric(
  event: string,
  fields: Record<string, unknown>,
  level: MetricLevel = "info",
  env: string | undefined = process.env.NODE_ENV,
  sink: MetricSink = console,
): void {
  if (env === "test") return;
  const line = `[metric] ${formatMetric(event, fields)}`;
  if (level === "error") sink.error(line);
  else if (level === "warn") sink.warn(line);
  else if (env === "production") sink.info(line);
  else sink.debug(line);
}

export function logMetric(
  event: string,
  fields: Record<string, unknown>,
  level: MetricLevel = "info",
): void {
  emitMetric(event, fields, level);
}
