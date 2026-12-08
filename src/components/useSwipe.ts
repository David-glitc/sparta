import { useCallback, useRef } from "react";

/**
 * Horizontal swipe gesture.
 *
 * Calls `onSwipeLeft` / `onSwipeRight` when a touch drag exceeds `threshold`
 * px. Returns touch handlers to spread on the target element.
 */
export function useSwipe({
  onSwipeLeft,
  onSwipeRight,
  threshold = 50,
  enabled = true,
}: {
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  threshold?: number;
  enabled?: boolean;
}) {
  const startX = useRef(0);
  const active = useRef(false);

  const touchStart = useCallback(
    (e: React.TouchEvent) => {
      if (!enabled) return;
      const touch = e.touches[0];
      if (!touch) return;
      startX.current = touch.clientX;
      active.current = true;
    },
    [enabled]
  );

  const touchEnd = useCallback(
    (e: React.TouchEvent) => {
      if (!enabled || !active.current) return;
      active.current = false;
      const touch = e.changedTouches[0];
      if (!touch) return;
      const dx = touch.clientX - startX.current;
      if (dx <= -threshold) {
        onSwipeLeft?.();
      } else if (dx >= threshold) {
        onSwipeRight?.();
      }
    },
    [enabled, threshold, onSwipeLeft, onSwipeRight]
  );

  return { onTouchStart: touchStart, onTouchEnd: touchEnd };
}
