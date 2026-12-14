import { ErrorPanel } from "@/components/ui/error-panel";
import { KIND_COPY, isRetryingKind, type SourceErrorInfo } from "@/lib/source-error";

export type { SourceErrorInfo };

/**
 * Renders a degraded read on the server. Centered in whatever rail or section
 * hosts it, so a failed row never stretches into a broken-looking box.
 */
export function SourceErrorPanel({ info }: { info: SourceErrorInfo }) {
  const copy = KIND_COPY[info.kind];
  const retrySeconds =
    isRetryingKind(info.kind) && info.retryAfterSeconds !== undefined
      ? Math.min(info.retryAfterSeconds, 60)
      : undefined;

  return (
    <div className="mx-auto flex w-full max-w-2xl justify-center py-8">
      <ErrorPanel
        title={copy.title}
        message={copy.body}
        action={
          retrySeconds !== undefined ? (
            <p className="font-mono text-[0.75rem] uppercase tracking-[0.14em] text-muted-foreground">
              Retrying in {retrySeconds}s
            </p>
          ) : undefined
        }
      />
    </div>
  );
}
