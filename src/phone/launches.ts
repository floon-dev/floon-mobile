// What the user starts agents with, so that starting the usual one is a
// tap: the machine and project last chosen, the project last chosen on
// each machine, and how often each agent was started. Kept between
// starts, read once when the app starts.

import type { AgentKind, ProjectId } from '@/protocol';

import { load, save } from './storage';

const KEY = 'launches';
/** The kind floons before revision 5 had for Gemini CLI. */
const GEMINI = 'gemini';

export interface Launches {
  /** The machine last started on. */
  machine?: string;
  /** The project last started in, on each machine. */
  projects: Record<string, ProjectId>;
  /** How many agents of each kind were started. */
  agents: Partial<Record<AgentKind, number>>;
  /** The kind last started. */
  agent?: AgentKind;
}

let launches: Launches = { projects: {}, agents: {} };

/** Reads what was kept; until then, as if nothing was started yet. */
export async function loadLaunches(): Promise<void> {
  try {
    const stored = await load(KEY);
    if (!stored) return;
    const read = JSON.parse(stored) as Partial<Launches> & { floon?: unknown };
    // Kept under `floon` by earlier versions.
    const machine = read.machine ?? read.floon;
    const agents: Record<string, number> = typeof read.agents === 'object' && read.agents ? { ...read.agents } : {};
    // Gemini CLI, which Antigravity CLI took the place of: its starts count for Antigravity.
    if (typeof agents[GEMINI] === 'number') {
      agents.antigravity = (agents.antigravity ?? 0) + agents[GEMINI];
      delete agents[GEMINI];
    }
    const agent: string | undefined = typeof read.agent === 'string' ? read.agent : undefined;
    launches = {
      machine: typeof machine === 'string' ? machine : undefined,
      projects: typeof read.projects === 'object' && read.projects ? read.projects : {},
      agents,
      agent: (agent === GEMINI ? 'antigravity' : agent) as AgentKind | undefined,
    };
  } catch {
    // Unreadable: as if nothing was started.
  }
}

export function recallLaunches(): Launches {
  return launches;
}

/** Remembers that `agent` was started, new or continued, in `project` on `machine`. */
export function rememberLaunch(machine: string, project: ProjectId, agent: AgentKind) {
  launches = {
    machine,
    projects: { ...launches.projects, [machine]: project },
    agents: { ...launches.agents, [agent]: (launches.agents[agent] ?? 0) + 1 },
    agent,
  };
  void save(KEY, JSON.stringify(launches)).catch(() => {});
}
