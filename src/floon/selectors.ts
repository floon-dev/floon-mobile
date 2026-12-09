// What lists read of a floon, worked out once and kept: the same object as
// long as what it comes from is, so that lists subscribed to it draw again
// only when it changed. Pure, so tested in Node.

import type { LinkState } from '@/link/link';
import type { Overview, Workspace } from '@/protocol';

import { type Agent, type AgentSources, agentsOf } from './agents';
import type { Floon } from './store';

/** A floon as lists show it: what it is called, how it is connected and what is on it, not its conversations. */
export interface Machine {
  id: string;
  name: string;
  link: LinkState;
  workspace?: Workspace;
  overview?: Overview;
}

/** The machines made last, by floon. */
const machines = new Map<string, Machine>();

/** A floon as lists show it: its machine. */
export function machineOf({ id, name, state }: Floon): Machine {
  const last = machines.get(id);
  const { link, workspace, overview } = state;
  if (last?.name === name && last.link === link && last.workspace === workspace && last.overview === overview) {
    return last;
  }
  const machine = { id, name, link, workspace, overview };
  machines.set(id, machine);
  return machine;
}

/** The agents worked out last, by floon, with what they came from. */
const worked = new Map<string, { sources: AgentSources; agents: Agent[] }>();

/** The agents of `floon`. */
export function agentsOfFloon({ id, state }: Floon): Agent[] {
  const last = worked.get(id);
  const same = (key: keyof AgentSources) => last?.sources[key] === state[key];
  if (last && same('workspace') && same('activity') && same('overview')) return last.agents;
  const sources = { workspace: state.workspace, activity: state.activity, overview: state.overview };
  const agents = agentsOf(id, sources);
  worked.set(id, { sources, agents });
  return agents;
}

/** Drops what was kept of floon `id`, once it is forgotten. */
export function forgetSelections(id: string) {
  machines.delete(id);
  worked.delete(id);
}
