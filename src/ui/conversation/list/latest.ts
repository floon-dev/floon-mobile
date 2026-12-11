// Whether the list is away from its end, for the button that goes back
// there, and whether rows came since. Told by the list when it changes, not
// worked out on every scroll.

import type { LegendListRef } from '@legendapp/list/react-native';
import { type RefObject, useCallback, useState, useSyncExternalStore } from 'react';

export interface Latest {
  /** The list is scrolled away from its end. */
  away: boolean;
  /** Rows came after the last the user saw at the end. */
  fresh: boolean;
  /** For the list's `onReady`: it is placed at its end, and only from then can it be away. */
  placed: () => void;
}

/** `last` is the key of the list's last row. */
export function useLatest(list: RefObject<LegendListRef | null>, last: string | undefined): Latest {
  const [end] = useState(() => listEnd(list));
  // Until the list has scrolled to its end, where it opens, it is not there yet but not away either.
  const [isPlaced, setPlaced] = useState(false);
  const placed = useCallback(() => setPlaced(true), []);
  const away = useSyncExternalStore(end.subscribe, end.away) && isPlaced;
  const [seen, setSeen] = useState(last);
  if (!away && seen !== last) setSeen(last);
  return { away, fresh: away && last !== seen, placed };
}

/**
 * Whether the list is away from its end, as an outside store: the list tells
 * when that changes. Near the end counts as there: as near as the list
 * follows its end from (`maintainScrollAtEndThreshold`).
 */
function listEnd(list: RefObject<LegendListRef | null>) {
  return {
    subscribe: (changed: () => void) =>
      list.current?.getState().listen('isWithinMaintainScrollAtEndThreshold', changed) ?? (() => {}),
    // Before the list is laid out, it is at its end: it opens there.
    away: () => !(list.current?.getState().isWithinMaintainScrollAtEndThreshold ?? true),
  };
}
