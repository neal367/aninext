/**
 * Structured, log-based application metrics.
 *
 * Vercel captures `console.info/warn/error` in runtime logs, so one JSON line
 * per sampled window/event gives production visibility without an observability
 * SDK or client bundle. `formatMetric` is kept pure for tests; test runs stay
 * quiet so assertion output is not polluted by metrics.
 */
export function formatMetric(event: string, fields: Record<string, unknown>): string {
  return JSON.stringify({ event, ...fields });
}

export function logMetric(
  event: string,
  fields: Record<string, unknown>,
  level: "info" | "warn" | "error" = "info",
): void {
  if (process.env.NODE_ENV === "test") return;
  const line = `[metric] ${formatMetric(event, fields)}`;
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else if (process.env.NODE_ENV === "production") console.info(line);
  else console.debug(line);
}
