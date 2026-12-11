import { useCallback, useRef, useState } from 'react';
import { type GestureResponderEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

const REFRESH_THRESHOLD = 72;
const MAX_PULL_DISTANCE = 112;

/** Touch-based refresh for the Expo web build; native iOS/Android use RefreshControl. */
export function usePullToRefresh(options: {
  enabled: boolean;
  refreshing: boolean;
  onRefresh: () => void | Promise<void>;
}) {
  const [pullDistance, setPullDistance] = useState(0);
  const startPoint = useRef<{ x: number; y: number; identifier: number } | null>(null);
  const scrollY = useRef(0);
  const pullDistanceRef = useRef(0);

  const resetPull = useCallback(() => {
    pullDistanceRef.current = 0;
    setPullDistance(0);
  }, []);

  const onTouchStart = useCallback((event: GestureResponderEvent) => {
    if (!options.enabled || options.refreshing || scrollY.current > 2) return;
    const nativeEvent = event.nativeEvent;
    const touch = nativeEvent.touches?.[0] ?? nativeEvent.changedTouches?.[0] ?? nativeEvent;
    if (!Number.isFinite(touch.pageX) || !Number.isFinite(touch.pageY)) return;
    startPoint.current = { x: touch.pageX, y: touch.pageY, identifier: touch.identifier };
    resetPull();
  }, [options.enabled, options.refreshing, resetPull]);

  const onTouchMove = useCallback((event: GestureResponderEvent) => {
    const start = startPoint.current;
    if (!options.enabled || options.refreshing || !start) return;
    const nativeEvent = event.nativeEvent;
    const touch = nativeEvent.touches?.find((candidate) => candidate.identifier === start.identifier)
      ?? nativeEvent.touches?.[0]
      ?? nativeEvent;
    const deltaY = touch.pageY - start.y;
    const deltaX = touch.pageX - start.x;
    if (scrollY.current > 2 || deltaY <= 0 || Math.abs(deltaX) > Math.abs(deltaY)) {
      if (pullDistanceRef.current > 0) resetPull();
      return;
    }
    const nextDistance = Math.min(deltaY, MAX_PULL_DISTANCE);
    pullDistanceRef.current = nextDistance;
    setPullDistance(nextDistance);
  }, [options.enabled, options.refreshing, resetPull]);

  const finishTouch = useCallback(() => {
    startPoint.current = null;
    if (!options.enabled || options.refreshing) { resetPull(); return; }
    if (pullDistanceRef.current >= REFRESH_THRESHOLD) {
      resetPull();
      void options.onRefresh();
      return;
    }
    resetPull();
  }, [options.enabled, options.refreshing, options.onRefresh, resetPull]);

  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.current = Math.max(0, event.nativeEvent.contentOffset.y);
    if (scrollY.current > 2 && pullDistanceRef.current > 0) resetPull();
  }, [resetPull]);

  return { pullDistance, onTouchStart, onTouchMove, onTouchEnd: finishTouch, onTouchCancel: finishTouch, onScroll };
}
