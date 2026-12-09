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

export type Item = Entry | ToolsItem | TurnEndItem;

/**
 * The rows of `entries`. While the agent `working`, the last turn goes on.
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
  if (!working) endTurn();
  return items;
}

/** A tool call that went well, and has nothing to show: those fold into one line. */
function isDoneTool(entry: Entry): boolean {
  return entry.type === 'tool' && entry.state === 'done' && !entry.images;
}

function sameTools(a: ToolEntry[], b: ToolEntry[]): boolean {
  return a.length === b.length && a.every((tool, index) => tool === b[index]);
}

/** What a group of tool calls used, in a line: `Bash ×2 · Read`. */
export function toolNames(tools: ToolEntry[]): string {
  const counts = new Map<string, number>();
  for (const tool of tools) counts.set(tool.name, (counts.get(tool.name) ?? 0) + 1);
  return [...counts].map(([name, count]) => (count > 1 ? `${name} ×${count}` : name)).join(' · ');
}
