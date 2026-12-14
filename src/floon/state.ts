// What the app knows of one floon, built from floon's messages by
// `reduce`: pure, so that it is the same however messages arrive.

import type { LinkState } from '@/link/link';
import type {
  Activity,
  AgentSessions,
  Ask,
  AttachmentLimits,
  Conversation,
  Invite,
  Overview,
  PaneId,
  Presence,
  ProjectId,
  ServerMessage,
  SharedSession,
  Unshare,
  View,
  Workspace,
} from '@/protocol';
import { applyConversation } from '@/protocol';

export interface FloonState {
  link: LinkState;
  /** floon's version, once it welcomed the app. */
  version?: string;
  /** The additions to the protocol floon knows: the app sends only what it does. */
  revision?: number;
  /** What files may come with a prompt; none come where floon takes none. */
  attachments?: AttachmentLimits;
  /** What needs an update, when floon refused the app. */
  refused?: 'floon_too_old' | 'client_too_old';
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

/** `state` after `message`. Parts that did not change stay the same objects. */
export function reduce(state: FloonState, message: ServerMessage): FloonState {
  if ('welcome' in message) {
    const { floon, revision, attachments } = message.welcome;
    return { ...state, version: floon, revision, attachments: attachments ?? undefined, refused: undefined };
  }
  if ('refused' in message) {
    return { ...state, refused: message.refused.reason };
  }
  if ('preview_refused' in message) {
    const { project, origin } = message.preview_refused;
    const known = state.previewRefused?.[project] ?? [];
    if (known.includes(origin)) return state;
    return { ...state, previewRefused: { ...state.previewRefused, [project]: [...known, origin] } };
  }
  if (!('event' in message)) {
    return state;
  }
  const event = message.event;
  switch (event.type) {
    case 'model':
      return { ...state, workspace: event.workspace, view: event.view };
    case 'activity':
      return { ...state, activity: event.activity };
    case 'overview':
      return { ...state, overview: event.overview };
    case 'sessions':
      return { ...state, sessions: event.sessions };
    case 'sharing':
      return { ...state, sharing: { invites: event.invites, asks: event.asks, presence: event.presence } };
    case 'shared':
      return { ...state, shared: event.sessions };
    case 'unshared':
      return { ...state, unshared: { ...state.unshared, [event.pane]: event.why } };
    case 'conversation': {
      const before = state.conversations[event.pane] ?? undefined;
      const after = event.update
        ? keepEarlier(before, applyConversation(before, event.update), event.update.full)
        : null;
      return { ...state, conversations: { ...state.conversations, [event.pane]: after } };
    }
    case 'earlier': {
      const shown = state.conversations[event.pane];
      if (!shown || shown.session !== event.session) return state;
      const known = new Set(shown.entries.map((entry) => entry.id));
      const entries = [...event.entries.filter((entry) => !known.has(entry.id)), ...shown.entries];
      return {
        ...state,
        conversations: { ...state.conversations, [event.pane]: { ...shown, entries, earlier: event.earlier } },
      };
    }
    default:
      // Events for floon's own interface (files, git, screenshots), and
      // those that are not state (attention, errors).
      return state;
  }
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
