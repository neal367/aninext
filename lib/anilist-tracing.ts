import "server-only";
import { SpanStatusCode, context, trace, type Attributes, type Span } from "@opentelemetry/api";

const tracer = trace.getTracer("aninext.anilist");

let tracingEnabled: boolean | undefined;

/**
 * Whether an OpenTelemetry SDK provider is registered (true in production with
 * instrumentation.ts's registerOTel). The hot scheduler path checks this once
 * so local/test/no-SDK runs pay no span or promise-wrapper overhead.
 */
export function isAniListTracingEnabled(): boolean {
  if (tracingEnabled === undefined) {
    const probe = tracer.startSpan("aninext.tracing_probe");
    tracingEnabled = probe.isRecording();
    probe.end();
  }
  return tracingEnabled;
}

/**
 * Custom server span for scheduler phases that the automatic fetch
 * instrumentation cannot see: queue wait, origin attempts and stale fallback.
 */
export function withAniListSpan<T>(
  name: string,
  attributes: Attributes,
  run: (span: Span) => Promise<T>,
): Promise<T> {
  const span = tracer.startSpan(name, { attributes });
  return context.with(trace.setSpan(context.active(), span), async () => {
    try {
      return await run(span);
    } catch (error) {
      span.recordException(error instanceof Error ? error : String(error));
      span.setStatus({ code: SpanStatusCode.ERROR });
      throw error;
    } finally {
      span.end();
    }
  });
}
