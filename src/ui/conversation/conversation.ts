// A conversation's entries as the rows the app shows: tool calls that went
// well, one after another, fold into one row; a turn the agent finished
// ends with what it replied, to copy or share. Pure, so tested in Node.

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

/** The rows of the prompts `waiting`, those of `previous` kept where they did not change. */
export function waitingItems(waiting: Entry[], previous: WaitingItem[] = []): WaitingItem[] {
  return waiting.flatMap((prompt) => {
    if (prompt.type !== 'prompt') return [];
    const old = previous.find((item) => item.prompt === prompt);
    return [old ?? { type: 'waiting', id: `waiting:${prompt.id}`, prompt }];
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
