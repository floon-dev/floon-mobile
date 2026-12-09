// The rows of the agent list, worked out apart from drawing them: tested in Node.

import type { Agent, Machine } from '@/floon/hooks';
import { LINK_WORDS, STATUS_WORDS } from '@/ui/words';

/** A row of the agent list. */
export type Item =
  | { kind: 'heading'; key: string; title: string; note?: string; machine: boolean; first: boolean }
  | { kind: 'question'; key: string; agent: Agent }
  | { kind: 'agent'; key: string; agent: Agent; first: boolean; last: boolean; project: boolean; agentKind: boolean }
  | { kind: 'empty'; key: string; text: string };

/**
 * The rows of the list: in the overview, the agents that ask something
 * first; then each machine, its state where it is not connected, and its
 * agents, or that none run. In the panel, a row says its project and agent
 * only where they differ between a machine's agents.
 */
export function agentListItems(machines: Machine[], agents: Agent[], panel: boolean, previous: Item[] = []): Item[] {
  const list: Item[] = [];
  const asking = panel ? [] : agents.filter((agent) => agent.activity.question);
  if (asking.length > 0) {
    list.push({ kind: 'heading', key: 'needs-you', title: STATUS_WORDS.needs_input, machine: false, first: true });
    for (const agent of asking) list.push({ kind: 'question', key: `q-${agent.machine}-${agent.pane}`, agent });
  }
  for (const machine of machines) {
    const own = agents.filter((agent) => agent.machine === machine.id);
    const note = machine.link === 'open' ? undefined : LINK_WORDS[machine.link];
    list.push({
      kind: 'heading',
      key: `f-${machine.id}`,
      title: machine.name,
      note,
      machine: true,
      first: list.length === 0,
    });
    const project = new Set(own.map((agent) => agent.project.id)).size > 1;
    const agentKind = new Set(own.map((agent) => agent.activity.kind)).size > 1;
    if (own.length === 0 && machine.link === 'open') {
      list.push({ kind: 'empty', key: `e-${machine.id}`, text: 'No agents running' });
    }
    own.forEach((agent, index) =>
      list.push({
        kind: 'agent',
        key: `a-${agent.machine}-${agent.pane}`,
        agent,
        first: index === 0,
        last: index === own.length - 1,
        project,
        agentKind,
      }),
    );
  }
  return keepSame(list, previous);
}

/** `items`, those that did not change the objects they were in `previous`, so that their rows need not draw again. */
function keepSame(items: Item[], previous: Item[]): Item[] {
  const before = new Map(previous.map((item) => [item.key, item]));
  return items.map((item) => {
    const old = before.get(item.key);
    return old && shallowEqual(old, item) ? old : item;
  });
}

function shallowEqual(a: object, b: object): boolean {
  const keys = Object.keys(a);
  const other = b as Record<string, unknown>;
  return (
    keys.length === Object.keys(b).length && keys.every((key) => (a as Record<string, unknown>)[key] === other[key])
  );
}
