// What the info sheet of an agent asks its machine, while it is open: the
// model its session goes on with, and what it did. Asked again when the
// agent starts or stops working, as that changes it.

import { useEffect, useState } from 'react';

import { agentModels, readWork } from '@/floon/actions';
import type { AgentKind, AgentModels, ModelChoice, PaneId, ProjectId, Status } from '@/protocol';

import { sumOf, type WorkSum } from './agent-info';

interface Asked {
  machine: string;
  pane: PaneId;
  kind: AgentKind;
  project: ProjectId;
  session?: string | null;
  status: Status;
}

export interface AgentInfo {
  /** The model and effort it goes on with; none while asked, or where its machine cannot tell. */
  model?: { choice: ModelChoice; effort?: string | null };
  /** What it did; null before its first prompt, or where its machine cannot tell; none while asked. */
  work?: WorkSum | null;
}

export function useAgentInfo({ machine, pane, kind, project, session, status }: Asked): AgentInfo {
  const [models, setModels] = useState<AgentModels>();
  const [work, setWork] = useState<WorkSum | null>();
  useEffect(() => {
    let live = true;
    agentModels(machine, pane).then(
      (read) => {
        if (live) setModels(read);
      },
      // Without it, the sheet shows no model.
      () => {},
    );
    return () => {
      live = false;
    };
  }, [machine, pane, status]);
  useEffect(() => {
    let live = true;
    const read = session ? readWork(machine, kind, project, session).then(sumOf) : Promise.resolve(null);
    read.then(
      (sum) => {
        if (live) setWork(sum);
      },
      () => {
        if (live) setWork(null);
      },
    );
    return () => {
      live = false;
    };
  }, [machine, kind, project, session, status]);
  const current = models?.current;
  const choice = current ? models.models.find((each) => each.id === current.model) : undefined;
  return { model: choice && current ? { choice, effort: current.effort } : undefined, work };
}
