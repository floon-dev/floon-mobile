// Reading a conversation's earlier entries as the user scrolls back:
// floon sends only its last entries, and reads those before them a page
// at a time.

import { useRef, useState } from 'react';

import { readEarlier } from '@/floon/actions';
import { useReadsEarlier } from '@/floon/hooks';
import type { Conversation, PaneId } from '@/protocol';

/** Whether more came before the entries shown, and how reading them goes. */
export type Earlier =
  /** Nothing came before them. */
  | 'none'
  /** floon has more, but cannot send it: one older than reading back. */
  | 'only-in-floon'
  | 'more'
  | 'reading'
  | 'failed';

export interface EarlierEntries {
  state: Earlier;
  /** Reads the next page back, unless one is read or the last failed. */
  more(): void;
  /** Reads the next page back after it failed. */
  retry(): void;
}

export function useEarlier(machine: string, pane: PaneId, conversation: Conversation): EarlierEntries {
  const reads = useReadsEarlier(machine);
  const [reading, setReading] = useState(false);
  const [failed, setFailed] = useState(false);
  // One page at a time: the list may ask again before it drew the state.
  const busy = useRef(false);
  const first = conversation.entries[0]?.id;
  const able = reads && conversation.earlier && first !== undefined;

  const read = () => {
    if (!able || busy.current) return;
    busy.current = true;
    setReading(true);
    setFailed(false);
    readEarlier(machine, pane, conversation.session, first)
      .catch(() => setFailed(true))
      .finally(() => {
        busy.current = false;
        setReading(false);
      });
  };

  const state: Earlier = !conversation.earlier
    ? 'none'
    : !reads
      ? 'only-in-floon'
      : reading
        ? 'reading'
        : failed
          ? 'failed'
          : 'more';
  return {
    state,
    more: () => {
      if (!failed) read();
    },
    retry: read,
  };
}
