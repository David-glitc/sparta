import { useCallback, useRef, useState } from "react";

/**
 * Pull-to-refresh gesture for mobile web.
 *
 * Tracks touch movement from the top of the scroll container. When the user
 * pulls past a threshold and releases, `onRefresh` fires once. Returns the
 * current pull progress (0–1) so a caller can render a refresh indicator.
 */
export function usePullToRefresh(
  onRefresh: () => void | Promise<void>,
  { threshold = 70, enabled = true }: { threshold?: number; enabled?: boolean } = {}
) {
  const [progress, setProgress] = useState(0);
  const refreshing = useRef(false);
  const startY = useRef(0);
  const active = useRef(false);

  const touchStart = useCallback(
    (e: React.TouchEvent) => {
      if (!enabled || refreshing.current) return;
      // Only trigger when scrolled to the top.
      if (e.currentTarget.scrollTop > 0) return;
      const touch = e.touches[0];
      if (!touch) return;
      startY.current = touch.clientY;
      active.current = true;
    },
    [enabled]
  );

  const touchMove = useCallback(
    (e: React.TouchEvent) => {
      if (!enabled || !active.current || refreshing.current) return;
      const touch = e.touches[0];
      if (!touch) return;
      const dy = touch.clientY - startY.current;
      if (dy <= 0) return;
      // Prevent overscroll bounce while we own the pull.
      e.preventDefault();
      const p = Math.min(dy / threshold, 1.2);
      setProgress(p);
    },
    [enabled, threshold]
  );

  const touchEnd = useCallback(async () => {
    if (!enabled || !active.current || refreshing.current) return;
    active.current = false;
    const p = progress;
    setProgress(0);
    if (p >= 1) {
      refreshing.current = true;
      try {
        await onRefresh();
      } finally {
        refreshing.current = false;
      }
    }
  }, [enabled, onRefresh, progress]);

  return {
    progress,
    refreshing: refreshing.current,
    touchHandlers: {
      onTouchStart: touchStart,
      onTouchMove: touchMove,
      onTouchEnd: touchEnd,
    },
  };
}
