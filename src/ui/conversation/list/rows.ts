// What the conversation list shows: its rows, kept identical while they do
// not change, "Working…" under them while the agent works, the prompts sent
// that it has yet to take, the space before each, and long replies parsed
// before they are scrolled to.

import { useEffect, useMemo, useState } from 'react';

import type { Entry } from '@/protocol';
import { space } from '@/ui/kit/theme';

import {
  conversationItems,
  type Item,
  type Row,
  takenRows,
  type WaitingItem,
  waitingItems,
  withStatus,
} from '../conversation';
import { parseAhead } from '../markdown-view';

export type { Row } from '../conversation';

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
 * How long "Working…" stays once floon says the agent stopped, for what it
 * wrote last: that can come a moment later, and the line goes as it shows
 * rather than leaving a gap first.
 */
const WORKING_LINGERS = 1000;

/**
 * Whether the agent is shown working: while it does, and once it stopped
 * before it replied, till more of its `entries` come.
 */
export function useShownWorking(working: boolean, entries: Entry[]): boolean {
  const [was, setWas] = useState({ working, stoppedAt: undefined as Entry[] | undefined });
  if (was.working !== working) {
    const replied = entries.at(-1)?.type === 'reply';
    setWas({ working, stoppedAt: working || replied ? undefined : entries });
  }
  const { stoppedAt } = was;
  const lingers = stoppedAt !== undefined && stoppedAt === entries;
  useEffect(() => {
    if (!lingers) return;
    const done = setTimeout(() => setWas((now) => ({ ...now, stoppedAt: undefined })), WORKING_LINGERS);
    return () => clearTimeout(done);
  }, [lingers]);
  return working || lingers;
}

/**
 * The rows of a conversation, and of the prompts `waiting` for the agent
 * after them. Those that did not change stay identical, so that they do
 * not draw again: worked out again only when it changes. A prompt the agent
 * takes is the row it was while it waited, in the same place: it only stops
 * being faded.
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
  // The rows of the prompts taken, by their entries' ids.
  const [taken, setTaken] = useState<ReadonlyMap<string, string>>(new Map());
  if (waitingChanged && changed) {
    const more = takenRows(last.entries, entries, lastWaiting.items, sent);
    if (more.size > 0) setTaken(new Map([...taken, ...more]));
  }
  const [named] = useState(() => new WeakMap<Entry, Entry>());
  return useMemo(() => {
    const shown = taken.size === 0 ? items : items.map((item) => (isEntry(item) ? renamed(item, taken, named) : item));
    return withStatus(shown, working, sent);
  }, [items, working, sent, taken, named]);
}

function isEntry(item: Item): item is Entry {
  return item.type !== 'tools' && item.type !== 'turn-end' && item.type !== 'waiting';
}

/** `entry` under the id of the row it was while it waited, the same object while it is the same. */
function renamed(entry: Entry, taken: ReadonlyMap<string, string>, named: WeakMap<Entry, Entry>): Entry {
  const id = taken.get(entry.id);
  if (id === undefined) return entry;
  let copy = named.get(entry);
  if (!copy) {
    copy = { ...entry, id };
    named.set(entry, copy);
  }
  return copy;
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
