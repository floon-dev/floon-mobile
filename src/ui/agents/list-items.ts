// The rows of the agent list, worked out apart from drawing them: tested in Node.

import type { Agent, Machine } from '@/floon/hooks';
import { LINK_WORDS, SHARED_WITH_ME, STATUS_WORDS } from '@/ui/words';

/** What a heading heads: what needs the user, one of their machines, the sessions others share, or one owner's of those. */
export type HeadingRole = 'needs' | 'machine' | 'shared' | 'owner';

/** A row of the agent list. */
export type Item =
  | { kind: 'heading'; key: string; title: string; note?: string; role: HeadingRole; first: boolean }
  | { kind: 'question'; key: string; agent: Agent }
  | { kind: 'agent'; key: string; agent: Agent; first: boolean; last: boolean; project: boolean; agentKind: boolean }
  | { kind: 'empty'; key: string; text: string };

/**
 * The rows of the list: in the overview, the agents that ask something
 * the user may answer first; then each machine, its state where it is not
 * connected, and its agents, or that none run; then the sessions others
 * share with the user, owner by owner. In the panel, a row says its project and agent only
 * where they differ between a machine's agents.
 */
export function agentListItems(machines: Machine[], agents: Agent[], panel: boolean, previous: Item[] = []): Item[] {
  const list: Item[] = [];
  // Only what the user may answer: a guest who reads is not asked.
  const asking = panel ? [] : agents.filter((agent) => agent.activity.question && agent.answers);
  if (asking.length > 0) {
    list.push({ kind: 'heading', key: 'needs-you', title: STATUS_WORDS.needs_input, role: 'needs', first: true });
    for (const agent of asking) list.push({ kind: 'question', key: `q-${agent.machine}-${agent.pane}`, agent });
  }
  const owners = machines.filter((machine) => machine.guest);
  for (const machine of [...machines.filter((each) => !each.guest), ...owners]) {
    if (machine === owners[0]) {
      list.push({ kind: 'heading', key: 'shared', title: SHARED_WITH_ME, role: 'shared', first: list.length === 0 });
    }
    const own = agents.filter((agent) => agent.machine === machine.id);
    const note = machine.link === 'open' ? undefined : LINK_WORDS[machine.link];
    list.push({
      kind: 'heading',
      key: `f-${machine.id}`,
      title: machine.name,
      note,
      role: machine.guest ? 'owner' : 'machine',
      first: list.length === 0,
    });
    const project = new Set(own.map((agent) => agent.project.id)).size > 1;
    const agentKind = new Set(own.map((agent) => agent.activity.kind)).size > 1;
    // Someone else's floon is gone from the list with the last session it shares.
    if (own.length === 0 && machine.link === 'open' && !machine.guest) {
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
