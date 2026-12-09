// What the app says of the state floon tells it, in the same words
// everywhere.

import type { LinkState } from '@/floon/hooks';
import type { Overview, Status } from '@/protocol';

/** How an agent is doing. */
export const STATUS_WORDS: Record<Status, string> = {
  needs_input: 'Needs you',
  working: 'Working',
  ready: 'Ready',
  running: 'Running',
  idle: 'Idle',
};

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
export function busyWords(overview: Overview | undefined): string {
  const working = overview?.working.length ?? 0;
  const waiting = overview?.waiting.length ?? 0;
  return [working ? `${working} working` : '', waiting ? `${waiting} waiting` : ''].filter(Boolean).join(' · ');
}
