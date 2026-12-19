/** Neutral shell fallback while the dynamic `[slug]` param streams in. */
export function MediaSubpageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <div className="flex items-center gap-4">
        <div className="shimmer h-20 w-14 shrink-0 rounded-[2px]" />
        <div className="min-w-0 flex-1 space-y-3">
          <div className="shimmer h-3 w-24 rounded-[2px]" />
          <div className="shimmer h-10 w-2/3 rounded-[2px]" />
        </div>
      </div>
      <div className="mt-10 grid grid-cols-1 gap-x-10 gap-y-3 sm:grid-cols-2">
        {Array.from({ length: 10 }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 py-3">
            <div className="shimmer h-16 w-12 shrink-0 rounded-[2px]" />
            <div className="flex-1 space-y-2">
              <div className="shimmer h-3.5 w-3/4 rounded-[2px]" />
              <div className="shimmer h-2.5 w-1/3 rounded-[2px]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
