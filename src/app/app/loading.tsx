export default function AppLoading() {
  return (
    <div className="min-h-screen bg-[var(--bg)] px-4 py-6 sm:px-6">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="hidden space-y-3 lg:col-span-3 lg:block">
          <div className="skeleton-shimmer h-10 w-40 rounded-2xl" />
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="skeleton-shimmer h-10 w-full rounded-xl" />
          ))}
        </div>
        <div className="space-y-4 lg:col-span-6">
          <div className="flex gap-2.5 overflow-hidden">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton-shimmer h-24 w-44 shrink-0 rounded-2xl" />
            ))}
          </div>
          {[1, 2, 3].map((i) => (
            <div key={i} className="gloss-card squircle-lg space-y-3 p-5">
              <div className="flex items-center gap-3">
                <div className="skeleton-shimmer h-10 w-10 rounded-full" />
                <div className="space-y-1.5">
                  <div className="skeleton-shimmer h-3.5 w-32 rounded-full" />
                  <div className="skeleton-shimmer h-2.5 w-20 rounded-full" />
                </div>
              </div>
              <div className="skeleton-shimmer h-4 w-full rounded-full" />
              <div className="skeleton-shimmer h-28 w-full rounded-2xl" />
            </div>
          ))}
        </div>
        <div className="hidden space-y-4 lg:col-span-3 lg:block">
          <div className="skeleton-shimmer h-36 w-full rounded-2xl" />
          <div className="skeleton-shimmer h-56 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
