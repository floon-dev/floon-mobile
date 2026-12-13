// What was written to an agent but not sent yet, one text for each agent:
// kept while the app runs, so that it is there again when its
// conversation opens again.

import type { AgentAddress } from './last-agent';

const unsent = new Map<string, string>();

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
