// What the app offers to start in a floon: its projects, the agents
// installed there, and the sessions an agent saved, to continue. Pure, so
// that it is tested in Node.

import type { AgentKind, AgentSession, PaneId, Project, ProjectId } from '@/protocol';

import type { FloonState } from './state';

/** The sessions offered to continue, at most. */
export const RECENT_SESSIONS = 15;

/** The floon's projects, in the order floon shows them. */
export function projectsOf(state: Pick<FloonState, 'workspace' | 'overview'>): Project[] {
  const { workspace, overview } = state;
  if (!workspace) return [];
  if (!overview) return workspace.projects;
  const byId = new Map(workspace.projects.map((project) => [project.id, project]));
  return overview.projects.map((id) => byId.get(id)).filter((project): project is Project => project !== undefined);
}

/** A saved session, and the pane it is open in, if it is. */
export interface Offered {
  session: AgentSession;
  pane?: PaneId;
}

/** The latest sessions saved in `project`, those open in a pane with it. */
export function recentSessions(
  state: Pick<FloonState, 'sessions' | 'activity' | 'workspace'>,
  project: ProjectId,
): Offered[] {
  const sessions = state.sessions?.projects[project] ?? [];
  return sessions.slice(0, RECENT_SESSIONS).map((session) => {
    const pane = paneWithSession(state, session.agent, session.id);
    return pane ? { session, pane } : { session };
  });
}

/**
 * The pane in which `agent` works on session `id`, or, as floon starts,
 * is about to continue it: floon notes in each pane the session it holds.
 */
export function paneWithSession(
  state: Pick<FloonState, 'activity' | 'workspace'>,
  agent: AgentKind,
  id: string,
): PaneId | undefined {
  const panes = state.activity?.panes ?? {};
  const running = Object.keys(panes).find((pane) => {
    const working = panes[pane]?.agent;
    return working?.kind === agent && working.session === id;
  });
  if (running) return running;
  for (const project of state.workspace?.projects ?? []) {
    for (const tab of project.tabs) {
      for (const pane of tab.panes) if (pane.session?.agent === agent && pane.session.id === id) return pane.id;
    }
  }
  return undefined;
}

/** The panes of `project`. */
export function panesOf(state: Pick<FloonState, 'workspace'>, project: ProjectId): Set<PaneId> {
  const found = state.workspace?.projects.find((each) => each.id === project);
  return new Set(found?.tabs.flatMap((tab) => tab.panes.map((pane) => pane.id)) ?? []);
}

/** A pane of `project` that is not among `before`: the one a launch opened. */
export function newPane(
  state: Pick<FloonState, 'workspace'>,
  project: ProjectId,
  before: Set<PaneId>,
): PaneId | undefined {
  for (const pane of panesOf(state, project)) if (!before.has(pane)) return pane;
  return undefined;
}

/** `installed`, the agents started most often first; the rest in floon's order. */
export function byUse(installed: AgentKind[], used: Partial<Record<AgentKind, number>>): AgentKind[] {
  return installed
    .map((agent, index) => ({ agent, index, used: used[agent] ?? 0 }))
    .sort((a, b) => b.used - a.used || a.index - b.index)
    .map(({ agent }) => agent);
}

/**
 * The project of `projects` to start in unless the user chooses another:
 * `first` (the one last started in), else the one worked in latest, else
 * floon's first. The projects stay in floon's order.
 */
export function lastWorkedIn(projects: Project[], sessions: FloonState['sessions'], first?: ProjectId) {
  const latest = (project: Project) => sessions?.projects[project.id]?.[0]?.updated ?? 0;
  return (
    projects.find((project) => project.id === first) ??
    projects.reduce<Project | undefined>(
      (best, each) => (!best || latest(each) > latest(best) ? each : best),
      undefined,
    )
  );
}
