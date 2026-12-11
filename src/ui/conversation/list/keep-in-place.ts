// A row that opens, as a tool call does, grows downward: it asks the list to
// keep it where it is on the screen, rather than the list keeping another
// row in place and moving this one, or following its end and moving all.
// The list holds still so from then, as from a prompt sent, until the user
// scrolls.

import type { LegendListRef } from '@legendapp/list/react-native';
import { createContext, type RefObject, use, useCallback, useState } from 'react';

/** The list the rows are drawn in. */
export interface Shown {
  list: RefObject<LegendListRef | null>;
  /** The list holds still, rather than following its end, until the user scrolls. */
  hold(): void;
}

export const ShownList = createContext<Shown | null>(null);

/** The key of the row a component is drawn in. */
export const RowKey = createContext<string | undefined>(undefined);

/** Call before the row changes its size: it stays where it is on the screen. */
export function useKeepInPlace(): () => void {
  const shown = use(ShownList);
  const key = use(RowKey);
  return () => {
    if (shown === null || key === undefined) return;
    shown.hold();
    shown.list.current?.anchorVisibleContent({ key });
  };
}

/** Whether the list holds still rather than following its end: from `hold` until `release`. */
export function useHold() {
  const [holding, setHolding] = useState(false);
  const hold = useCallback(() => setHolding(true), []);
  const release = useCallback(() => setHolding(false), []);
  return { holding, hold, release };
}
