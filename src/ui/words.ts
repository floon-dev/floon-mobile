// What the app says of the state floon tells it, in the same words
// everywhere.

import type { LinkState } from '@/floon/hooks';
import type { QuestionPart, Status, Unshare } from '@/protocol';

/** How an agent is doing. */
export const STATUS_WORDS: Record<Status, string> = {
  needs_input: 'Needs you',
  working: 'Working',
  ready: 'Ready',
  running: 'Running',
  idle: 'Idle',
};

/** Under a prompt sent that the agent has not taken yet: it does after its turn or its step. */
export const WAITS_FOR_AGENT = 'Waits for the agent';

/** A session shared with the user while no agent runs in it, as while the owner's floon starts again. */
export const WAITING_FOR_AGENT = 'Waiting for the agent';

/**
 * How an agent is doing, in a word or two. One the user reads along in
 * (`answers` false) waits for an answer from someone else, not from them.
 */
export function statusWords(status: Status, answers = true): string {
  return status === 'needs_input' && !answers ? 'Waits for an answer' : STATUS_WORDS[status];
}

/** How an agent called `name` is doing, as a sentence: `Codex is working`, `Codex needs you`. */
export function statusSentence(name: string, status: Status): string {
  return status === 'needs_input' ? `${name} needs you` : `${name} is ${STATUS_WORDS[status].toLowerCase()}`;
}

/** How the app is connected to a floon. */
export const LINK_WORDS: Record<LinkState, string> = {
  open: 'Connected',
  connecting: 'Connecting…',
  offline: 'Offline',
};

/** What a machine's agents are busy with: `2 working · 1 waiting`, or nothing. */
export function busyWords({ working, waiting }: { working: number; waiting: number }): string {
  return [working ? `${working} working` : '', waiting ? `${waiting} waiting` : ''].filter(Boolean).join(' · ');
}

/** Where a question is among those an agent asks together: `Color · 1 of 2`. */
export function questionPlace(header: string | null | undefined, part: QuestionPart | null | undefined): string {
  return [header, part ? `${part.number} of ${part.count}` : ''].filter(Boolean).join(' · ');
}

/** What heads the sessions others share with the user. */
export const SHARED_WITH_ME = 'Shared with me';

/** Why a session shared with the user ended. */
export const UNSHARE_WORDS: Record<Unshare, string> = {
  removed: 'Removed by the owner',
  ended: 'The session ended',
  left: 'You left',
};

/** How someone is in a shared session: `Online · Writes`. */
export function guestWords({ online, writes }: { online: boolean; writes: boolean }): string {
  return `${online ? 'Online' : 'Offline'} · ${writes ? 'Writes' : 'Reads'}`;
}

/** How long an invite still lets people in: `4 min left`. */
export function inviteLeft(until: number, now: number): string {
  const minutes = Math.ceil((until * 1000 - now) / 60_000);
  return minutes > 1 ? `${minutes} min left` : 'Under a minute left';
}
