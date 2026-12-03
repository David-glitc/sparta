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
      startX.current = e.touches[0].clientX;
      active.current = true;
    },
    [enabled]
  );

  const touchEnd = useCallback(
    (e: React.TouchEvent) => {
      if (!enabled || !active.current) return;
      active.current = false;
      const dx = e.changedTouches[0].clientX - startX.current;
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
