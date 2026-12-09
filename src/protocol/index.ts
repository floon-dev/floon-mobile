// floon's protocol, as the app uses it: the types generated from floon's
// schemas (generated.ts, `npm run protocol`), and what applies their
// updates. See docs/protocol.md in floon.

import type { AgentKind, ConversationUpdate, Entry } from './generated';

export * from './generated';

/** A session's conversation, as updates build it. */
export interface Conversation {
  agent: AgentKind;
  session: string;
  entries: Entry[];
  /** Earlier entries were left out. */
  earlier: boolean;
}

/**
 * `conversation` with `update` applied, as floon's
 * `ConversationUpdate::apply`: a full update replaces it, another replaces
 * the entries with the same id and appends the new ones. Entries that did
 * not change stay the same objects, so that their rows are not drawn
 * again.
 */
export function applyConversation(conversation: Conversation | undefined, update: ConversationUpdate): Conversation {
  const { agent, session, earlier } = update;
  if (update.full || !conversation) {
    return { agent, session, earlier, entries: update.entries };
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
  return { agent, session, earlier, entries };
}

/** An agent's product name, as floon shows it. */
const AGENT_NAMES: Record<AgentKind, string> = {
  claude_code: 'Claude Code',
  codex: 'Codex',
  antigravity: 'Antigravity CLI',
  open_code: 'OpenCode',
  aider: 'Aider',
  cursor_agent: 'Cursor Agent',
  amp: 'Amp',
  copilot: 'Copilot',
};

/** An agent's product name; one this app does not know yet, such as a newer floon's, by a plain word. */
export function agentName(kind: AgentKind): string {
  return AGENT_NAMES[kind] ?? 'Agent';
}
