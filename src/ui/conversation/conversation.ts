// A conversation's entries as the rows the app shows: tool calls that went
// well, one after another, fold into one row; a turn the agent finished
// ends with what it replied, to copy or share; the prompts sent that wait
// for the agent follow, each the row it stays once taken. Pure, so tested
// in Node.

import type { Entry } from '@/protocol';

export type ToolEntry = Extract<Entry, { type: 'tool' }>;

/** Tool calls that went well, one after another. */
export interface ToolsItem {
  type: 'tools';
  id: string;
  tools: ToolEntry[];
}

/** The end of a turn the agent finished: all it replied in it. */
export interface TurnEndItem {
  type: 'turn-end';
  id: string;
  text: string;
}

/** A prompt sent that the agent has not taken yet: it shows as the prompt it will be. */
export interface WaitingItem {
  type: 'waiting';
  id: string;
  prompt: PromptEntry;
}

export type PromptEntry = Extract<Entry, { type: 'prompt' }>;

export type Item = Entry | ToolsItem | TurnEndItem | WaitingItem;

/**
 * The row of a prompt that waits, and stays once the agent took it. floon
 * numbers those of a pane anew once none wait: when it was sent tells
 * them apart.
 */
function waitingId(prompt: Entry): string {
  return prompt.at ? `waiting:${prompt.id}@${prompt.at}` : `waiting:${prompt.id}`;
}

/** The rows of the prompts `waiting`, those of `previous` kept where they did not change. */
export function waitingItems(waiting: Entry[], previous: WaitingItem[] = []): WaitingItem[] {
  return waiting.flatMap((prompt) => {
    if (prompt.type !== 'prompt') return [];
    const old = previous.find((item) => item.prompt === prompt);
    return [old ?? { type: 'waiting', id: waitingId(prompt), prompt }];
  });
}

/**
 * The rows of `entries`. While the agent `working`, the last turn goes on,
 * unless `previous` already ended it.
 * Items of `previous` that did not change come back identical, so that
 * their rows need not draw again.
 */
export function conversationItems(entries: Entry[], working: boolean, previous: Item[] = []): Item[] {
  const before = new Map(previous.map((item) => [item.id, item]));
  const items: Item[] = [];
  let replies: Entry[] = [];

  const endTurn = () => {
    if (replies.length === 0) return;
    const text = replies.map((reply) => (reply.type === 'reply' ? reply.text : '')).join('\n\n');
    const id = `turn-end:${replies[replies.length - 1].id}`;
    const old = before.get(id);
    items.push(old?.type === 'turn-end' && old.text === text ? old : { type: 'turn-end', id, text });
    replies = [];
  };

  for (let at = 0; at < entries.length; at++) {
    const entry = entries[at];
    if (entry.type === 'prompt') endTurn();
    if (entry.type === 'reply') replies.push(entry);
    if (isDoneTool(entry)) {
      let end = at;
      while (end + 1 < entries.length && isDoneTool(entries[end + 1])) end++;
      if (end > at) {
        const tools = entries.slice(at, end + 1) as ToolEntry[];
        const id = `tools:${entry.id}`;
        const old = before.get(id);
        items.push(old?.type === 'tools' && sameTools(old.tools, tools) ? old : { type: 'tools', id, tools });
        at = end;
        continue;
      }
    }
    items.push(entry);
  }
  // A turn shown as ended stays so while nothing came after it: the agent
  // starts working on a prompt a moment before the prompt shows.
  const last = entries.at(-1);
  if (!working || (last !== undefined && before.has(`turn-end:${last.id}`))) endTurn();
  return items;
}

/** A tool call that went well, and has nothing to show: those fold into one line. */
function isDoneTool(entry: Entry): boolean {
  return entry.type === 'tool' && entry.state === 'done' && !entry.images;
}

function sameTools(a: ToolEntry[], b: ToolEntry[]): boolean {
  return a.length === b.length && a.every((tool, index) => tool === b[index]);
}

/**
 * "Working…" under the last row while the agent works, or that the prompts
 * sent wait for it (`waits`). A row, not the list's footer: the room under a
 * sent prompt is reckoned from the rows after it, and stays right when this
 * one goes. Named after the row it follows: rows that come above it are new
 * to the list, which keeps what the user reads in place rather than this; and
 * the line under a prompt that waits is the one under it once it is taken.
 */
export interface WorkingRow {
  type: 'working';
  id: `working:${string}`;
  waits?: boolean;
}

export type Row = Item | WorkingRow;

/**
 * The rows of the prompts that stopped waiting as `after` came: in order,
 * each to the prompt new among the entries. floon takes a prompt out of
 * those that wait as it shows among the entries, in the same update.
 */
export function takenRows(
  before: Entry[],
  after: Entry[],
  waited: WaitingItem[],
  waiting: WaitingItem[],
): Map<string, string> {
  const still = new Set(waiting.map((item) => item.id));
  const left = waited.filter((item) => !still.has(item.id));
  if (left.length === 0) return new Map();
  const known = new Set(before.map((entry) => entry.id));
  const shown = after.filter((entry) => entry.type === 'prompt' && !known.has(entry.id));
  return new Map(shown.slice(-left.length).map((entry, at) => [entry.id, left[at].id]));
}

/**
 * `items` with "Working…" and the prompts `sent` after them. A turn shown
 * as ended works on the prompts sent: the line under them says they wait,
 * and says "Working…" there once the agent took them. A turn that goes on
 * works above them.
 */
export function withStatus(items: Item[], working: boolean, sent: WaitingItem[]): Row[] {
  if (!working && sent.length === 0) return items;
  const ended = items.length === 0 || items.at(-1)?.type === 'turn-end';
  const rows: Row[] = items.slice();
  if (working && !(ended && sent.length > 0)) rows.push({ type: 'working', id: `working:${items.at(-1)?.id ?? ''}` });
  const lastSent = sent.at(-1);
  if (lastSent) rows.push(...sent, { type: 'working', id: `working:${lastSent.id}`, waits: true });
  return rows;
}
