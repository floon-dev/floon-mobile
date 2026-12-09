// The agents of a floon, as the app lists them: worked out from the
// workspace, what runs and floon's overview, in the order floon shows its
// projects.

import type { AgentActivity, PaneId, Project, ProjectColor, Status } from '@/protocol';

import type { FloonState } from './state';

/** The parts of a floon's state its agents are worked out from. */
export type AgentSources = Pick<FloonState, 'workspace' | 'activity' | 'overview'>;

/** An agent running in a pane of a floon. */
export interface Agent {
  machine: string;
  pane: PaneId;
  project: { id: string; name: string; color: ProjectColor };
  /** What floon calls it: the name the user gave, else the session's title. */
  label: string;
  status: Status;
  activity: AgentActivity;
}

/** The agents on `machine`, project by project. */
export function agentsOf(machine: string, state: AgentSources): Agent[] {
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
              machine,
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
