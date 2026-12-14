// What lists read of a floon, worked out once and kept: the same object as
// long as what it comes from is, so that lists subscribed to it draw again
// only when it changed. Pure, so tested in Node.

import type { LinkState } from '@/link/link';
import type { Project } from '@/protocol';

import { type Agent, type AgentSources, agentsOf } from './agents';
import { projectsOf } from './sessions';
import { type AskShown, asksShown } from './sharing';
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
  /** Someone else's, whose sessions are shared with the user. */
  guest: boolean;
}

/** The machines made last, by floon. */
const machines = new Map<string, Machine>();

/** A floon as lists show it: its machine, the same object while that is. */
export function machineOf({ id, name, guest = false, state }: Floon): Machine {
  const last = machines.get(id);
  const { link, overview, shared } = state;
  const working = overview?.working.length ?? shared?.filter((session) => session.status === 'working').length ?? 0;
  // On someone else's floon, only what waits on the user: where they write.
  const waiting =
    overview?.waiting.length ??
    shared?.filter((session) => session.status === 'needs_input' && session.writes).length ??
    0;
  const shown = projectsOf(state);
  const projects = last && sameItems(last.projects, shown) ? last.projects : shown;
  if (
    last?.name === name &&
    last.link === link &&
    last.projects === projects &&
    last.working === working &&
    last.waiting === waiting &&
    last.guest === guest
  ) {
    return last;
  }
  const machine = { id, name, link, projects, working, waiting, guest };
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
  if (last && same('workspace') && same('activity') && same('overview') && same('shared')) return last.agents;
  const sources = {
    workspace: state.workspace,
    activity: state.activity,
    overview: state.overview,
    shared: state.shared,
  };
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

/** What asks were worked out from last, by floon, and what they were. */
const asked = new Map<string, { from: unknown[]; asks: AskShown[] }>();

const NO_ASKS: AskShown[] = [];

/**
 * The asks waiting on the user's own `floon`, in words: the same array
 * while what they are worked out from is, and one empty array where there
 * are none.
 */
export function asksOfFloon(floon: Floon): AskShown[] {
  const { workspace, sharing } = floon.state;
  if (!sharing?.asks.length) return NO_ASKS;
  // The sessions' labels, from its agents.
  const agents = agentsOfFloon(floon);
  const from = [workspace, sharing, agents];
  const last = asked.get(floon.id);
  if (last && sameItems(last.from, from)) return last.asks;
  const label = (pane: string) => agents.find((agent) => agent.pane === pane)?.label ?? 'A session';
  const asks = asksShown(floon.id, workspace, sharing, label);
  asked.set(floon.id, { from, asks });
  return asks;
}

/** Drops what was kept of floon `id`, once it is forgotten. */
export function forgetSelections(id: string) {
  machines.delete(id);
  worked.delete(id);
  asked.delete(id);
}
