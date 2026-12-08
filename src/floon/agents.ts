// The agents of a floon, as the app lists them: worked out from the
// workspace, what runs and floon's overview, in the order floon shows its
// projects.

import type { AgentActivity, PaneId, Project, ProjectColor, Status } from '@/protocol';

import type { FloonState } from './state';

/** The parts of a floon's state its agents are worked out from. */
export type AgentSources = Pick<FloonState, 'workspace' | 'activity' | 'overview'>;

/** An agent running in a pane of a floon. */
export interface Agent {
  floon: string;
  pane: PaneId;
  project: { id: string; name: string; color: ProjectColor };
  /** What floon calls it: the name the user gave, else the session's title. */
  label: string;
  status: Status;
  activity: AgentActivity;
}

/** The agents of floon `floon`, project by project. */
export function agentsOf(floon: string, state: AgentSources): Agent[] {
  const { workspace, activity, overview } = state;
  if (!workspace || !activity || !overview) return [];
  const projects = new Map(workspace.projects.map((project) => [project.id, project]));
  return overview.projects
    .map((id) => projects.get(id))
    .filter((project): project is Project => project !== undefined)
    .flatMap((project) =>
      project.tabs.flatMap((tab) =>
        tab.panes.flatMap((pane): Agent[] => {
          const agent = activity.panes[pane.id]?.agent;
          const summary = overview.panes[pane.id];
          if (!agent || !summary) return [];
          return [
            {
              floon,
              pane: pane.id,
              project: { id: project.id, name: project.name, color: project.color },
              label: summary.label,
              status: summary.status,
              activity: agent,
            },
          ];
        }),
      ),
    );
}

/** Agents that ask something first, then those at work, then the others. */
export function byUrgency(agents: Agent[]): Agent[] {
  const rank: Record<Status, number> = { needs_input: 0, working: 1, ready: 2, running: 3, idle: 4 };
  return agents.slice().sort((a, b) => rank[a.status] - rank[b.status]);
}
