// What screens read of the floons, each subscribed to only what it shows,
// and the types and pure helpers they read it with.

import { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import type { LinkState } from '@/link/link';
import { type SavedFloon, savedFloons } from '@/phone/saved';
import type { AgentKind, AttachmentLimits, Conversation, PaneId, ProjectId } from '@/protocol';

import type { Agent } from './agents';
import { READS_EARLIER, READS_IMAGES } from './connection';
import { connection } from './connections';
import { type KeptFile, keptFile, toolImage, type ToolImageAddress } from './kept-files';
import { previewOf, refusedOrigins, routedHosts } from './preview';
import { agentsOfFloon, type Machine, machineOf } from './selectors';
import { byUse, lastWorkedIn, projectsOf, recentSessions } from './sessions';
import { useFloons } from './store';

export type { Agent } from './agents';
export type { KeptFile, ToolImageAddress } from './kept-files';
export type { Offered } from './sessions';
export type { Machine } from './selectors';
export type { LinkState };

/**
 * Every floon, in the order they were added. Follows only what lists show
 * of them, not the conversations, which change with every word an agent
 * writes.
 */
export function useMachines(): Machine[] {
  return useFloons(useShallow(({ floons }) => Object.values(floons).map(machineOf)));
}

/** Whether the app is paired with any machine. */
export function useAnyMachine(): boolean {
  return useFloons(({ floons }) => Object.keys(floons).length > 0);
}

/**
 * Whether an agent needs the user, but the one at `except`. A yes or no,
 * so that what shows it draws again only when that changes.
 */
export function useAnyWaiting(except?: { machine: string; pane: PaneId }): boolean {
  return useFloons(({ floons }) =>
    Object.values(floons).some((floon) =>
      agentsOfFloon(floon).some(
        (agent) =>
          agent.status === 'needs_input' && !(agent.machine === except?.machine && agent.pane === except?.pane),
      ),
    ),
  );
}

/** The connected machine to start an agent on: `near` if it is connected, else the first that is. */
export function useStartOn(near?: string): string | undefined {
  return useFloons(({ floons }) => {
    const connected = Object.values(floons).filter((floon) => floon.state.link === 'open');
    return (connected.find((floon) => floon.id === near) ?? connected[0])?.id;
  });
}

/** The floon `id`, as lists show it. */
export function useMachine(id: string): Machine | undefined {
  return useFloons(({ floons }) => (floons[id] ? machineOf(floons[id]) : undefined));
}

/** What the user calls the floon `id`: the slice to subscribe to where only its name shows. */
export function useMachineName(id: string): string | undefined {
  return useFloons(({ floons }) => floons[id]?.name);
}

/** What the app knows of `machine`, but its conversations, which change far more often. */
function useFloonSources(machine: string) {
  return useFloons(
    useShallow(({ floons }) => {
      const it = floons[machine];
      return {
        name: it?.name,
        link: it?.state.link,
        workspace: it?.state.workspace,
        overview: it?.state.overview,
        sessions: it?.state.sessions,
        activity: it?.state.activity,
      };
    }),
  );
}

const NO_AGENTS: Agent[] = [];

/**
 * The agents of every floon. Follows only what they are worked out from,
 * not the conversations, which change far more often.
 */
export function useAgents(): Agent[] {
  const lists = useFloons(useShallow(({ floons }) => Object.values(floons).map(agentsOfFloon)));
  return useMemo(() => lists.flat(), [lists]);
}

/** The agent in `pane` on `machine`, while it runs. */
export function useAgent(machine: string, pane: PaneId): Agent | undefined {
  const agents = useFloons(({ floons }) => (floons[machine] ? agentsOfFloon(floons[machine]) : NO_AGENTS));
  return useMemo(() => agents.find((agent) => agent.pane === pane), [agents, pane]);
}

/**
 * The conversation in `pane` on `machine`, watched while the component
 * shows: `undefined` until floon told it, `null` if there is none.
 */
export function useConversation(machine: string, pane: PaneId): Conversation | null | undefined {
  useEffect(() => connection(machine)?.watchConversation(pane), [machine, pane]);
  return useFloons(({ floons }) => floons[machine]?.state.conversations[pane]);
}

/** Whether `machine` reads a conversation's earlier entries for the app, a page at a time. */
export function useReadsEarlier(machine: string): boolean {
  return useFloons(({ floons }) => (floons[machine]?.state.revision ?? 0) >= READS_EARLIER);
}

/** Whether `machine`'s floon sends the images tools returned. */
export function useReadsImages(machine: string): boolean {
  return useFloons(({ floons }) => (floons[machine]?.state.revision ?? 0) >= READS_IMAGES);
}

/** `project`'s web app on `machine`, while floon opens it and it is on: where it opens, and the hosts that go to floon. */
export function useWebApp(
  machine: string,
  project: ProjectId | undefined,
): { address: string; hosts: string[] } | undefined {
  const preview = useFloons(({ floons }) => (project ? previewOf(floons[machine]?.state ?? {}, project) : undefined));
  return useMemo(() => (preview ? { address: preview.address, hosts: routedHosts(preview) } : undefined), [preview]);
}

const NO_ORIGINS: string[] = [];

/** The origins `project`'s web app on `machine` reached for, which it does not allow yet. */
export function useRefusedOrigins(machine: string, project: ProjectId): string[] {
  const preview = useFloons(({ floons }) => previewOf(floons[machine]?.state ?? {}, project));
  const refused = useFloons(({ floons }) => floons[machine]?.state.previewRefused?.[project]);
  return useMemo(() => (preview && refused ? refusedOrigins(preview, refused) : NO_ORIGINS), [preview, refused]);
}

/** Whether the paired floons were read, so that "none" means none. */
export function useLoaded(): boolean {
  return useFloons(({ loaded }) => loaded);
}

/** What files `machine` takes with a prompt; `undefined` where it takes none. */
export function useAttachmentLimits(machine: string): AttachmentLimits | undefined {
  return useFloons(({ floons }) => floons[machine]?.state.attachments);
}

const NOT_YET: KeptFile = { failed: false };

/** The file `id` on `machine`, fetched once `load` is true. */
export function useKeptFile(machine: string, id: string, load = true): KeptFile {
  // Which file it is about: a list reuses rows for others.
  const [file, setFile] = useState<KeptFile & { of?: string }>({ failed: false });
  const of = `${machine}\n${id}`;
  useEffect(() => {
    if (!load) return;
    let current = true;
    keptFile(machine, id).then(
      (kept) => current && setFile({ of, uri: kept.uri, failed: false }),
      () => current && setFile({ of, failed: true }),
    );
    return () => {
      current = false;
    };
  }, [machine, id, of, load]);
  return file.of === of ? file : NOT_YET;
}

/** The image a tool returned, fetched while shown; `{ failed: true }` if floon could not send it. */
export function useToolImage(machine: string, image: ToolImageAddress): KeptFile {
  const [file, setFile] = useState<KeptFile & { of?: string }>({ failed: false });
  const { pane, session, tool, index } = image;
  const of = `${machine}\n${session}\n${tool}\n${index}`;
  useEffect(() => {
    let current = true;
    toolImage(machine, { pane, session, tool, index }).then(
      (kept) => current && setFile({ of, uri: kept.uri, failed: false }),
      () => current && setFile({ of, failed: true }),
    );
    return () => {
      current = false;
    };
  }, [machine, pane, session, tool, index, of]);
  return file.of === of ? file : NOT_YET;
}

/** What the user started before, to choose it again: on this machine, and on any. */
export interface StartedBefore {
  /** The project last started in on this machine. */
  project?: ProjectId;
  /** How many agents of each kind were started. */
  agents: Partial<Record<AgentKind, number>>;
  /** The kind last started. */
  agent?: AgentKind;
}

/**
 * What there is to start on `machine`, for the New agent screen: its
 * projects, in floon's order, the one worked in lately chosen; its agents, those started most
 * first; and the sessions saved in the project chosen, to continue. What
 * was chosen last time is chosen until the user chooses otherwise.
 */
export function useStartChoices(
  machine: string,
  before: StartedBefore,
  chosenProject?: ProjectId,
  chosenAgent?: AgentKind,
) {
  const { name, link, workspace, overview, sessions, activity } = useFloonSources(machine);
  // floon sends the saved sessions only while they are shown.
  useEffect(() => connection(machine)?.watchSessions(), [machine]);
  const projects = useMemo(() => projectsOf({ workspace, overview }), [workspace, overview]);
  const project =
    projects.find((each) => each.id === chosenProject) ?? lastWorkedIn(projects, sessions, before.project);
  const installed = useMemo(() => byUse(sessions?.installed ?? [], before.agents), [sessions, before.agents]);
  const agent = [chosenAgent, before.agent, installed[0]].find(
    (each): each is AgentKind => !!each && installed.includes(each),
  );
  const recent = useMemo(
    () => (project ? recentSessions({ sessions, activity, workspace }, project.id) : []),
    [sessions, activity, workspace, project],
  );
  return { name, connected: link === 'open', overview, projects, project, installed, agent, recent };
}

/** How floon `id` was paired, as this phone keeps it: read again when it is renamed. */
export function usePairing(id: string): SavedFloon | undefined {
  const [saved, setSaved] = useState<SavedFloon>();
  const name = useFloons(({ floons }) => floons[id]?.name);
  useEffect(() => {
    let current = true;
    void savedFloons().then((list) => current && setSaved(list.find((each) => each.key === id)));
    return () => {
      current = false;
    };
  }, [id, name]);
  return saved;
}
