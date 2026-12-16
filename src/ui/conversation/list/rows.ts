// What the conversation list shows: its rows, kept identical while they do
// not change, "Working…" under them while the agent works and the prompts
// sent that it has yet to take under that, the space before each, and long
// replies parsed before they are scrolled to.

import { useEffect, useMemo, useState } from 'react';

import type { Entry } from '@/protocol';
import { space } from '@/ui/kit/theme';

import { conversationItems, type Item, type WaitingItem, waitingItems } from '../conversation';
import { parseAhead } from '../markdown-view';

/**
 * "Working…" under the last row while the agent works. A row, not the list's
 * footer: the room under a sent prompt is reckoned from the rows after it, and
 * stays right when this one goes. Named after the row it follows: rows that
 * come above it are new to the list, which keeps what the user reads in place
 * rather than this.
 */
export interface WorkingRow {
  type: 'working';
  id: `working:${string}`;
}

export type Row = Item | WorkingRow;

/**
 * The entries to show: those read before the first shown wait while the
 * user moves the list (`moving`), and show when it rests.
 */
export function useSteadyEntries(entries: Entry[], moving: boolean): Entry[] {
  const [first, setFirst] = useState(entries[0]?.id);
  if (!moving && first !== entries[0]?.id) setFirst(entries[0]?.id);
  // Where the first shown is now: past the start when entries came before it.
  const at = moving && first !== undefined ? entries.findIndex((entry) => entry.id === first) : 0;
  return useMemo(() => (at > 0 ? entries.slice(at) : entries), [entries, at]);
}

/**
 * The rows of a conversation, and of the prompts `waiting` for the agent
 * after them. Those that did not change stay identical, so that they do
 * not draw again: worked out again only when it changes.
 */
export function useRows(entries: Entry[], working: boolean, waiting: Entry[]): Row[] {
  const [last, setLast] = useState(() => ({ entries, working, items: conversationItems(entries, working) }));
  const changed = last.entries !== entries || last.working !== working;
  const items = changed ? conversationItems(entries, working, last.items) : last.items;
  if (changed) setLast({ entries, working, items });
  const [lastWaiting, setLastWaiting] = useState(() => ({ waiting, items: waitingItems(waiting) }));
  const waitingChanged = lastWaiting.waiting !== waiting;
  const sent: WaitingItem[] = waitingChanged ? waitingItems(waiting, lastWaiting.items) : lastWaiting.items;
  if (waitingChanged) setLastWaiting({ waiting, items: sent });
  return useMemo(() => {
    const rows: Row[] = working ? [...items, { type: 'working', id: `working:${items.at(-1)?.id ?? ''}` }] : items;
    return sent.length > 0 ? [...rows, ...sent] : rows;
  }, [items, working, sent]);
}

/**
 * The space above a row: more above a prompt, which starts a turn, little
 * above a turn's end, which belongs to the reply before it. Part of the row,
 * so that a row is as tall as what it takes.
 */
export function spaceBefore(previous: Row | undefined, item: Row): number {
  if (!previous) return 0;
  if (item.type === 'prompt' || item.type === 'waiting') return space.xxl;
  if (item.type === 'turn-end') return space.xs;
  return space.m;
}

/**
 * Long replies parsed while the app is idle, the latest first: a reply
 * parsed before its row shows is as tall from the start as it stays. Not
 * the one being written: it changes with every word.
 */
export function useParsedAhead(entries: Entry[], working: boolean) {
  useEffect(() => {
    const texts: string[] = [];
    for (let at = entries.length - 1; at >= 0; at--) {
      const entry = entries[at];
      if (entry.type === 'reply') texts.push(entry.text);
    }
    return parseAhead(working ? texts.slice(1) : texts);
  }, [entries, working]);
}
