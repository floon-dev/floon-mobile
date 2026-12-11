// Whether the user moves the list: from their touch until it comes to rest.
// Rows that come above while it moves wait until then: Android keeps what
// the user sees in place by moving the scroll, and the fling that goes on
// does not know, so the content would hop back.

import { useCallback, useEffect, useRef, useState } from 'react';

/** How long after the finger lifts a fling has to begin: past it, the list rests. */
const FLING_STARTS_WITHIN = 80;

export interface Moving {
  moving: boolean;
  onScrollBeginDrag(): void;
  onScrollEndDrag(): void;
  onMomentumScrollBegin(): void;
  onMomentumScrollEnd(): void;
}

export function useMoving(): Moving {
  const [moving, setMoving] = useState(false);
  const resting = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stay = () => clearTimeout(resting.current);
  useEffect(() => stay, []);
  return {
    moving,
    onScrollBeginDrag: useCallback(() => {
      stay();
      setMoving(true);
    }, []),
    // No fling follows a slow lift: the list rests unless one begins.
    onScrollEndDrag: useCallback(() => {
      stay();
      resting.current = setTimeout(() => setMoving(false), FLING_STARTS_WITHIN);
    }, []),
    onMomentumScrollBegin: useCallback(() => {
      stay();
      setMoving(true);
    }, []),
    onMomentumScrollEnd: useCallback(() => {
      stay();
      setMoving(false);
    }, []),
  };
}
