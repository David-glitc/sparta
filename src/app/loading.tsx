export default function Loading() {
  return (
    <div className="min-h-screen bg-[var(--bg)] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex items-center justify-between">
          <div className="skeleton-shimmer h-10 w-36 rounded-2xl" />
          <div className="skeleton-shimmer h-10 w-28 rounded-full" />
        </div>
        <div className="grid gap-8 pt-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="skeleton-shimmer h-7 w-48 rounded-full" />
            <div className="skeleton-shimmer h-16 w-full max-w-lg rounded-2xl" />
            <div className="skeleton-shimmer h-16 w-4/5 max-w-md rounded-2xl" />
            <div className="flex gap-3 pt-2">
              <div className="skeleton-shimmer h-12 w-36 rounded-full" />
              <div className="skeleton-shimmer h-12 w-36 rounded-full" />
            </div>
          </div>
          <div className="lg:col-span-5">
            <div className="gloss-card squircle-lg space-y-4 p-6">
              <div className="skeleton-shimmer h-5 w-32 rounded-full" />
              <div className="skeleton-shimmer h-20 w-full rounded-2xl" />
              <div className="grid grid-cols-2 gap-3">
                <div className="skeleton-shimmer h-12 rounded-xl" />
                <div className="skeleton-shimmer h-12 rounded-xl" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
