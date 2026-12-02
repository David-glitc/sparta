import React from "react";

export default function AppLoadingSplash() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
      <img
        src="/brand/2-logo-no-bg.png"
        alt="Loading SPARTA"
        className="h-14 w-14 animate-pulse object-contain"
      />
      <div className="h-1 w-24 overflow-hidden rounded-full bg-[var(--surface-2)]">
        <div className="skeleton-shimmer h-full w-full" />
      </div>
    </div>
  );
}
