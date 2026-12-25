// The agents of a floon, as the app lists them: worked out from the
// workspace, what runs and floon's overview, in the order floon shows its
// projects. On someone else's floon, the sessions shared with the user.

import {
  type Activity,
  type AgentActivity,
  type PaneId,
  panesOf,
  type Project,
  type ProjectColor,
  type SharedSession,
  type Status,
} from '@/protocol';

import type { FloonState } from './state';

/** The parts of a floon's state its agents are worked out from. */
export type AgentSources = Pick<FloonState, 'workspace' | 'activity' | 'overview' | 'shared'>;

/** An agent running in a pane of a floon. */
export interface Agent {
  machine: string;
  pane: PaneId;
  project: { id: string; name: string; color: ProjectColor };
  /** What floon calls it: the name the user gave, else the session's title. */
  label: string;
  status: Status;
  activity: AgentActivity;
  /** Whether the user may answer it: always on their own floon, where the owner lets them write on someone else's. */
  answers: boolean;
  /** How many people it is shared with, on the user's own floon, where it is shared. */
  people?: number;
}

/** The agents on `machine`, project by project. */
export function agentsOf(machine: string, state: AgentSources): Agent[] {
  const { workspace, activity, overview, shared } = state;
  if (shared && activity) return sharedAgentsOf(machine, shared, activity);
  if (!workspace || !activity || !overview) return [];
  const projects = new Map(workspace.projects.map((project) => [project.id, project]));
  return overview.projects
    .map((id) => projects.get(id))
    .filter((project): project is Project => project !== undefined)
    .flatMap((project) =>
      project.tabs.flatMap((tab) =>
        panesOf(tab).flatMap((pane): Agent[] => {
          const agent = activity.panes[pane.id]?.agent;
          const summary = overview.panes[pane.id];
          if (!agent || !summary) return [];
          const people = pane.share?.guests.length;
          return [
            {
              machine,
              pane: pane.id,
              project: { id: project.id, name: project.name, color: project.color },
              label: summary.label,
              status: summary.status,
              activity: agent,
              answers: true,
              ...(pane.share ? { people } : {}),
            },
          ];
        }),
      ),
    );
}

/** The agents of the sessions shared with the user on someone else's floon, as it sends them. */
function sharedAgentsOf(machine: string, shared: SharedSession[], activity: Activity): Agent[] {
  return shared.flatMap((session): Agent[] => {
    const agent = activity.panes[session.pane]?.agent;
    if (!agent) return [];
    return [
      {
        machine,
        pane: session.pane,
        // A guest sees no projects, only what each is called.
        project: { id: session.project, name: session.project, color: session.color },
        label: session.label,
        status: session.status,
        activity: agent,
        answers: session.writes,
      },
    ];
  });
}
