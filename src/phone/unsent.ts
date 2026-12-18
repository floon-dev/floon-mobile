// What was written to an agent but not sent yet, one text and the files
// chosen for each agent: kept while the app runs, so that they are there
// again when its conversation opens again.

import type { Draft } from './attachments';
import type { AgentAddress } from './last-agent';

const unsent = new Map<string, string>();
const unsentFiles = new Map<string, Draft[]>();

const keyOf = ({ machine, pane }: AgentAddress) => `${machine}/${pane}`;

/** What was written to `agent` and not sent; empty if nothing was. */
export function unsentTo(agent: AgentAddress): string {
  return unsent.get(keyOf(agent)) ?? '';
}

/** Keeps `text` as what is written to `agent`; empty, forgets it. */
export function keepUnsent(agent: AgentAddress, text: string) {
  if (text.length > 0) unsent.set(keyOf(agent), text);
  else unsent.delete(keyOf(agent));
}

/** The files chosen for `agent` and not sent; none if none were. */
export function filesUnsentTo(agent: AgentAddress): Draft[] {
  return unsentFiles.get(keyOf(agent)) ?? [];
}

/** Keeps `files` as those chosen for `agent`; none, forgets them. */
export function keepUnsentFiles(agent: AgentAddress, files: Draft[]) {
  if (files.length > 0) unsentFiles.set(keyOf(agent), files);
  else unsentFiles.delete(keyOf(agent));
}
