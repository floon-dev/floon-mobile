// floon's protocol, as the app uses it: the types generated from floon's
// OpenRPC document (generated.ts, `npm run protocol`), its calls
// (calls.ts), and what applies its updates. See docs/develop/protocol.md
// in floon.

import type { AgentKind, ConversationUpdate, Entry, Pane, Tab } from './generated';

export * from './calls';
export * from './generated';

/** A session's conversation, as updates build it. */
export interface Conversation {
  agent: AgentKind;
  session: string;
  entries: Entry[];
  /** Earlier entries were left out. */
  earlier: boolean;
  /** Prompts sent that the agent has not taken yet, oldest first: each leaves as it shows among `entries`. */
  waiting: Entry[];
}

const NO_ENTRIES: Entry[] = [];

/**
 * `conversation` with `update` applied, as floon's
 * `ConversationUpdate::apply`: a full update replaces it, another replaces
 * the entries with the same id and appends the new ones. Entries that did
 * not change stay the same objects, so that their rows are not drawn
 * again.
 */
export function applyConversation(conversation: Conversation | undefined, update: ConversationUpdate): Conversation {
  const { agent, session, earlier } = update;
  // Every update has all that waits; the same, it stays the same list.
  const sent = update.waiting ?? NO_ENTRIES;
  const before = conversation?.waiting ?? NO_ENTRIES;
  const waiting = sameEntries(before, sent) ? before : sent;
  if (update.full || !conversation) {
    return { agent, session, earlier, entries: update.entries, waiting };
  }
  const entries = conversation.entries.slice();
  const index = new Map(entries.map((entry, at) => [entry.id, at]));
  for (const entry of update.entries) {
    const at = index.get(entry.id);
    if (at === undefined) {
      index.set(entry.id, entries.length);
      entries.push(entry);
    } else {
      entries[at] = entry;
    }
  }
  return { agent, session, earlier, entries, waiting };
}

/** Whether `a` and `b` hold the same entries, as floon sends them. */
function sameEntries(a: Entry[], b: Entry[]): boolean {
  return a.length === b.length && a.every((entry, at) => JSON.stringify(entry) === JSON.stringify(b[at]));
}

/** The panes of `tab`; none for one that shows a table. */
export function panesOf(tab: Tab): Pane[] {
  return 'panes' in tab ? tab.panes : [];
}

/** An agent's product name, as floon shows it. */
const AGENT_NAMES: Record<AgentKind, string> = {
  claude_code: 'Claude Code',
  codex: 'Codex',
  antigravity: 'Antigravity',
  open_code: 'OpenCode',
};

/** An agent's product name; one this app does not know, such as an older or newer floon's, by a plain word. */
export function agentName(kind: AgentKind): string {
  return AGENT_NAMES[kind] ?? 'Agent';
}
