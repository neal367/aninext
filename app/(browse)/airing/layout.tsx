export default function AiringLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <header className="relative overflow-hidden rounded-[3px] border border-border-soft/70 bg-surface-1/25 px-5 py-7 sm:px-8 sm:py-9">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,var(--signal-soft),transparent_58%)]"
        />
        <div className="relative">
          <h1 className="display text-[clamp(2.4rem,6vw,4rem)]">Schedule</h1>
          <p className="mt-3 max-w-xl text-[0.95rem] leading-7 text-pretty text-muted-foreground">
            Every episode airing this week, shown in your local timezone.
          </p>
        </div>
      </header>
      <div className="mt-6">{children}</div>
    </div>
  );
}
