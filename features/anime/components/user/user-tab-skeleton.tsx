/** Neutral shell fallback while the user/tab route params resolve. */
export function UserTabSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <div className="shimmer h-4 w-24 rounded-[2px]" />
      <div className="shimmer mt-4 h-12 w-64 rounded-[2px]" />
      <div className="mt-8 space-y-0.5">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 py-4">
            <div className="shimmer size-10 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="shimmer h-3.5 w-2/5 rounded-[2px]" />
              <div className="shimmer h-2.5 w-3/5 rounded-[2px]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
