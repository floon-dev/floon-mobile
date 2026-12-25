// What the app knows of one floon, built from what floon tells
// by `reduce`: pure, so that it is the same however messages arrive.

import type { LinkState } from '@/link/link';
import type {
  Activity,
  AgentSessions,
  Ask,
  AttachmentLimits,
  Conversation,
  Earlier,
  Initialized,
  Invite,
  Notification,
  Overview,
  PaneId,
  Presence,
  ProjectId,
  Right,
  SharedSession,
  Unshare,
  View,
  Workspace,
} from '@/protocol';
import { applyConversation } from '@/protocol';

export interface FloonState {
  link: LinkState;
  /** floon's version, once it let the app in. */
  version?: string;
  /** What the app may do there. */
  rights?: Right[];
  /** What files may come with a prompt; none come where floon takes none. */
  attachments?: AttachmentLimits;
  workspace?: Workspace;
  view?: View;
  activity?: Activity;
  overview?: Overview;
  sessions?: AgentSessions;
  /** The conversations of the panes watched; `null` where there is none. */
  conversations: Record<PaneId, Conversation | null>;
  /** The origins each project's web app reached for, which the project does not allow. */
  previewRefused?: Record<ProjectId, string[]>;
  /** The owner's: the links open to join sessions, who asks to join or write, who is online. */
  sharing?: Sharing;
  /** A guest's: the sessions shared with them, all they see of floon. */
  shared?: SharedSession[];
  /** A guest's: why sessions shared with them ended, by pane. */
  unshared?: Record<PaneId, Unshare>;
}

/** What floon tells its owner of sharing. */
export interface Sharing {
  invites: Invite[];
  asks: Ask[];
  presence: Presence;
}

export const initialState: FloonState = { link: 'connecting', conversations: {} };

/** `state` once floon let the app in, saying `floon` of itself. */
export function initialized(state: FloonState, { server, rights, attachments }: Initialized): FloonState {
  return { ...state, version: server.version, rights, attachments: attachments ?? undefined };
}

/** `state` after `told`. Parts that did not change stay the same objects. */
export function reduce(state: FloonState, told: Notification): FloonState {
  switch (told.method) {
    case 'workspace.changed':
      return { ...state, workspace: told.params.workspace, view: told.params.view };
    case 'workspace.activity':
      return { ...state, activity: told.params.activity };
    case 'workspace.overview':
      return { ...state, overview: told.params.overview };
    case 'agent.sessions':
      return { ...state, sessions: told.params.sessions };
    case 'sharing.changed': {
      const { invites, asks, presence } = told.params;
      return { ...state, sharing: { invites, asks, presence } };
    }
    case 'sharing.shared':
      return { ...state, shared: told.params.sessions };
    case 'sharing.unshared':
      return { ...state, unshared: { ...state.unshared, [told.params.pane]: told.params.why } };
    case 'project.preview_refused': {
      const { project, origin } = told.params;
      const known = state.previewRefused?.[project] ?? [];
      if (known.includes(origin)) return state;
      return { ...state, previewRefused: { ...state.previewRefused, [project]: [...known, origin] } };
    }
    case 'agent.conversation': {
      const { pane, update } = told.params;
      const before = state.conversations[pane] ?? undefined;
      const after = update ? keepEarlier(before, applyConversation(before, update), update.full) : null;
      return { ...state, conversations: { ...state.conversations, [pane]: after } };
    }
    default:
      // What the app does not subscribe to, and what a later floon tells.
      return state;
  }
}

/** `state` with a page of the entries before those of the conversation in `pane`, if it still shows `session`. */
export function withEarlier(state: FloonState, pane: PaneId, session: string, page: Earlier): FloonState {
  const shown = state.conversations[pane];
  if (!shown || shown.session !== session) return state;
  const known = new Set(shown.entries.map((entry) => entry.id));
  const entries = [...page.entries.filter((entry) => !known.has(entry.id)), ...shown.entries];
  return { ...state, conversations: { ...state.conversations, [pane]: { ...shown, entries, earlier: page.earlier } } };
}

/**
 * `after`, a conversation as floon sent it, with the entries the app read
 * before what floon sends kept: floon sends only its last entries, and
 * starts again from fewer when they grew many, while the user may have
 * read further back.
 */
function keepEarlier(before: Conversation | undefined, after: Conversation, full: boolean): Conversation {
  if (!before || before.agent !== after.agent || before.session !== after.session) return after;
  // Going on: what came before stays as it was, and so does whether more did.
  if (!full) return after.earlier === before.earlier ? after : { ...after, earlier: before.earlier };
  const first = after.entries[0];
  const at = first ? before.entries.findIndex((entry) => entry.id === first.id) : -1;
  if (at <= 0) return after;
  return { ...after, entries: [...before.entries.slice(0, at), ...after.entries], earlier: before.earlier };
}

/** `state` with the conversations of panes no longer watched dropped. */
export function keepConversations(state: FloonState, panes: Set<PaneId>): FloonState {
  const kept = Object.entries(state.conversations).filter(([pane]) => panes.has(pane));
  if (kept.length === Object.keys(state.conversations).length) return state;
  return { ...state, conversations: Object.fromEntries(kept) };
}
