"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw } from "@/components/icons";

interface PullToRefreshProps {
  children: React.ReactNode;
  onRefresh: () => void | Promise<void>;
  threshold?: number;
  enabled?: boolean;
}

export function PullToRefresh({
  children,
  onRefresh,
  threshold = 80,
  enabled = true,
}: PullToRefreshProps) {
  const [refreshing, setRefreshing] = useState(false);
  const [progress, setProgress] = useState(0);
  const startY = useRef(0);
  const active = useRef(false);
  const raf = useRef(0);

  const touchStart = useCallback(
    (e: React.TouchEvent) => {
      if (!enabled || refreshing) return;
      const target = e.currentTarget as HTMLElement;
      if (target.scrollTop > 0) return;
      startY.current = e.touches[0].clientY;
      active.current = true;
    },
    [enabled, refreshing]
  );

  const touchMove = useCallback(
    (e: React.TouchEvent) => {
      if (!enabled || !active.current || refreshing) return;
      const dy = e.touches[0].clientY - startY.current;
      if (dy <= 0) return;
      e.preventDefault();
      const p = Math.min(dy / threshold, 1.2);
      setProgress(p);
    },
    [enabled, threshold, refreshing]
  );

  const touchEnd = useCallback(async () => {
    if (!enabled || !active.current || refreshing) return;
    active.current = false;
    const p = progress;
    setProgress(0);
    if (p >= 1) {
      setRefreshing(true);
      try {
        await onRefresh();
      } finally {
        setRefreshing(false);
      }
    }
  }, [enabled, onRefresh, progress, refreshing]);

  // Sync refreshing prop state to local for the indicator while promise is in flight.
  useEffect(() => {
    // (kept minimal — local state driven by touchEnd above)
  }, []);

  const cancelAnimation = useCallback(() => {
    cancelAnimationFrame(raf.current);
  }, []);

  useEffect(() => {
    return cancelAnimation;
  }, [cancelAnimation]);

  const indicator = (
    <div
      className={`flex items-center justify-center gap-2 py-2 text-[var(--muted)] transition-transform duration-200 ${
        refreshing || progress > 0 ? "opacity-100" : "opacity-0 -translate-y-full"
      }`}
      style={{ transform: `translateY(${Math.min(progress, 1) * -100}%)` }}
    >
      {refreshing ? (
        <RefreshCw className="h-4 w-4 animate-spin" />
      ) : (
        <RefreshCw className="h-4 w-4" />
      )}
      <span className="text-[10px] font-semibold leading-none">
        {refreshing ? "Refreshing…" : progress > 0 ? "Pull to refresh" : ""}
      </span>
    </div>
  );

  return (
    <div
      onTouchStart={touchStart}
      onTouchMove={touchMove}
      onTouchEnd={touchEnd}
      onTouchCancel={() => {
        active.current = false;
        setProgress(0);
      }}
      className="relative min-h-[100dvh] overflow-y-auto"
      style={{ overscrollBehaviorY: "contain" }}
    >
      {indicator}
      {children}
    </div>
  );
}
