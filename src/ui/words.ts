// What the app says of the state floon tells it, in the same words
// everywhere.

import type { LinkState } from '@/floon/hooks';
import type { QuestionPart, Status } from '@/protocol';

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
export function busyWords({ working, waiting }: { working: number; waiting: number }): string {
  return [working ? `${working} working` : '', waiting ? `${waiting} waiting` : ''].filter(Boolean).join(' · ');
}

/** Where a question is among those an agent asks together: `Color · 1 of 2`. */
export function questionPlace(header: string | null | undefined, part: QuestionPart | null | undefined): string {
  return [header, part ? `${part.number} of ${part.count}` : ''].filter(Boolean).join(' · ');
}
