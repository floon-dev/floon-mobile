// What lists read of a floon, worked out once and kept: the same object as
// long as what it comes from is, so that lists subscribed to it draw again
// only when it changed. Pure, so tested in Node.

import type { LinkState } from '@/link/link';
import type { Project } from '@/protocol';

import { type Agent, type AgentSources, agentsOf } from './agents';
import { projectsOf } from './sessions';
import type { Floon } from './store';

/**
 * A floon as lists show it: what it is called, how it is connected, the
 * projects it shows and how many agents work and wait there. Not its
 * overview whole, which changes whenever an agent's status does.
 */
export interface Machine {
  id: string;
  name: string;
  link: LinkState;
  /** Its projects, as floon shows them. */
  projects: Project[];
  working: number;
  waiting: number;
}

/** The machines made last, by floon. */
const machines = new Map<string, Machine>();

/** A floon as lists show it: its machine, the same object while that is. */
export function machineOf({ id, name, state }: Floon): Machine {
  const last = machines.get(id);
  const { link, overview } = state;
  const working = overview?.working.length ?? 0;
  const waiting = overview?.waiting.length ?? 0;
  const shown = projectsOf(state);
  const projects = last && sameItems(last.projects, shown) ? last.projects : shown;
  if (
    last?.name === name &&
    last.link === link &&
    last.projects === projects &&
    last.working === working &&
    last.waiting === waiting
  ) {
    return last;
  }
  const machine = { id, name, link, projects, working, waiting };
  machines.set(id, machine);
  return machine;
}

function sameItems<T>(a: T[], b: T[]): boolean {
  return a.length === b.length && a.every((item, at) => item === b[at]);
}

/** The agents worked out last, by floon, with what they came from. */
const worked = new Map<string, { sources: AgentSources; agents: Agent[] }>();

/** The agents of `floon`. */
export function agentsOfFloon({ id, state }: Floon): Agent[] {
  const last = worked.get(id);
  const same = (key: keyof AgentSources) => last?.sources[key] === state[key];
  if (last && same('workspace') && same('activity') && same('overview')) return last.agents;
  const sources = { workspace: state.workspace, activity: state.activity, overview: state.overview };
  const agents = keepSame(agentsOf(id, sources), last?.agents ?? []);
  worked.set(id, { sources, agents });
  return agents;
}

/**
 * `agents`, with those that did not change the objects they were in
 * `before`, and `before` itself if none changed: floon sends what runs
 * whole, so that an agent's start elsewhere is new objects for all.
 */
function keepSame(agents: Agent[], before: Agent[]): Agent[] {
  const known = new Map(before.map((agent) => [agent.pane, agent]));
  let changed = agents.length !== before.length;
  const kept = agents.map((agent, at) => {
    const old = known.get(agent.pane);
    const same = old !== undefined && JSON.stringify(old) === JSON.stringify(agent);
    if (!same || before[at] !== old) changed = true;
    return same ? old : agent;
  });
  return changed ? kept : before;
}

/** Drops what was kept of floon `id`, once it is forgotten. */
export function forgetSelections(id: string) {
  machines.delete(id);
  worked.delete(id);
}
