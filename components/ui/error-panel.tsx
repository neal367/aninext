import { cn } from "@/lib/utils";

/**
 * The error panel shared by both error surfaces.
 *
 * Two very different mechanisms report failures: the route-level `app/error.tsx`
 * (a Client Component with `reset`) and `components/ui/error-boundary.tsx`
 * (`catchError`, which can also classify an AniList failure and retry). Their
 * *handling* differs and stays separate; their *appearance* must not, or the
 * site shows two different-looking "something broke" screens. Only the markup
 * lives here — each caller owns its copy, its digest source and its action.
 */
export function ErrorPanel({
  title,
  message,
  digest,
  action,
  className,
}: {
  title: string;
  message: string;
  digest?: string | undefined;
  /** The retry affordance: a button, or a rate-limit countdown. */
  action: React.ReactNode;
  className?: string | undefined;
}) {
  return (
    <div className={cn("flex flex-col items-start gap-3", className)}>
      <p className="font-mono text-[0.75rem] uppercase tracking-[0.16em] text-signal">Error</p>
      <h2 className="font-serif text-2xl leading-none tracking-[-0.03em]">{title}</h2>
      <p className="max-w-md text-sm leading-6 text-muted-foreground">{message}</p>
      {digest && (
        <p className="font-mono text-[0.75rem] uppercase tracking-[0.16em] text-muted-foreground">
          Ref {digest}
        </p>
      )}
      {action}
    </div>
  );
}

/** The standard "Try again" action, identical on every surface. */
export function RetryButton({ onRetry }: { onRetry: () => void }) {
  return (
    <button
      type="button"
      onClick={onRetry}
      className="mt-1 cursor-pointer border-b border-border-soft pb-1 font-mono text-[0.8125rem] uppercase tracking-[0.16em] text-foreground transition-colors hover:border-signal hover:text-signal focus-ring-wide"
    >
      Try again
    </button>
  );
}
