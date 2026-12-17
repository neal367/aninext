import { cn } from "@/lib/utils";

/**
 * Shared failure surface. Centered and compact so it fits any page rail — a
 * hero, a sidebar section, or a full route — without drawing another box or
 * dumping a developer digest into the reading flow.
 */
export function ErrorPanel({
  title,
  message,
  action,
  className,
}: {
  title: string;
  message: string;
  /** The retry affordance: a button, or a rate-limit countdown. */
  action: React.ReactNode;
  className?: string | undefined;
}) {
  return (
    <div
      role="alert"
      className={cn("flex w-full max-w-md flex-col items-center gap-2.5 text-center", className)}
    >
      <p className="font-mono text-[0.6875rem] uppercase tracking-[0.16em] text-signal">
        Unavailable
      </p>
      <h2 className="font-serif text-2xl leading-tight tracking-[-0.03em]">{title}</h2>
      <p className="max-w-sm text-sm leading-6 text-muted-foreground">{message}</p>
      {action}
    </div>
  );
}

/** The standard retry action, identical on every surface. */
export function RetryButton({ onRetry }: { onRetry: () => void }) {
  return (
    <button
      type="button"
      onClick={onRetry}
      className="mt-1 inline-flex min-h-10 cursor-pointer items-center justify-center rounded-[2px] bg-signal px-4 font-mono text-[0.75rem] uppercase tracking-[0.14em] text-signal-foreground transition-colors hover:bg-signal-strong focus-ring"
    >
      Try again
    </button>
  );
}
