"use client";

import { useCallback, useRef, useState } from "react";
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
  threshold = 90,
  enabled = true,
}: PullToRefreshProps) {
  const [refreshing, setRefreshing] = useState(false);
  const [progress, setProgress] = useState(0);
  const startY = useRef(0);
  const active = useRef(false);

  const isAtPageTop = () => {
    if (typeof window === "undefined") return false;
    return (window.scrollY || document.documentElement.scrollTop || 0) <= 1;
  };

  const touchStart = useCallback(
    (e: React.TouchEvent) => {
      if (!enabled || refreshing || !isAtPageTop()) {
        active.current = false;
        return;
      }
      const touch = e.touches[0];
      if (!touch) return;
      startY.current = touch.clientY;
      active.current = true;
    },
    [enabled, refreshing]
  );

  const touchMove = useCallback(
    (e: React.TouchEvent) => {
      if (!enabled || !active.current || refreshing) return;
      if (!isAtPageTop()) {
        active.current = false;
        setProgress(0);
        return;
      }
      const touch = e.touches[0];
      if (!touch) return;
      const dy = touch.clientY - startY.current;
      if (dy <= 12) {
        if (progress !== 0) setProgress(0);
        return;
      }
      const p = Math.min((dy - 12) / threshold, 1.2);
      setProgress(p);
    },
    [enabled, threshold, refreshing, progress]
  );

  const touchEnd = useCallback(async () => {
    if (!enabled || !active.current || refreshing) return;
    active.current = false;
    const p = progress;
    setProgress(0);
    if (p >= 1 && isAtPageTop()) {
      setRefreshing(true);
      try {
        await onRefresh();
      } finally {
        setRefreshing(false);
      }
    }
  }, [enabled, onRefresh, progress, refreshing]);

  return (
    <div
      onTouchStart={touchStart}
      onTouchMove={touchMove}
      onTouchEnd={touchEnd}
      onTouchCancel={() => {
        active.current = false;
        setProgress(0);
      }}
      className="relative"
    >
      {(refreshing || progress > 0.15) && (
        <div className="flex items-center justify-center gap-2 py-2 text-[var(--muted)]">
          <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          <span className="text-[11px] font-semibold leading-none">
            {refreshing ? "Refreshing live feed…" : progress >= 1 ? "Release to refresh" : "Pull to refresh"}
          </span>
        </div>
      )}
      {children}
    </div>
  );
}
