// What screens read of the floons, each subscribed to only what it shows.

import { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import type { Conversation, PaneId } from '@/protocol';

import { type Agent, type AgentSources, agentsOf } from './agents';
import { connection } from './connections';
import { keptFile } from './kept-files';
import { type Floon, useFloons } from './store';

/** Every floon, in the order they were added. */
export function useFloonList(): Floon[] {
  return useFloons(useShallow(({ floons }) => Object.values(floons)));
}

/**
 * The agents of every floon. Follows only what they are worked out from,
 * not the conversations, which change far more often.
 */
export function useAgents(): Agent[] {
  const sources = useFloons(
    useShallow(({ floons }) =>
      Object.values(floons).flatMap(({ id, state }) => [id, state.workspace, state.activity, state.overview]),
    ),
  );
  return useMemo(() => {
    const agents: Agent[] = [];
    for (let at = 0; at < sources.length; at += 4) {
      const [id, workspace, activity, overview] = sources.slice(at, at + 4) as [
        string,
        AgentSources['workspace'],
        AgentSources['activity'],
        AgentSources['overview'],
      ];
      agents.push(...agentsOf(id, { workspace, activity, overview }));
    }
    return agents;
  }, [sources]);
}

/** The agent in `pane` of `floon`, while it runs. */
export function useAgent(floon: string, pane: PaneId): Agent | undefined {
  const [workspace, activity, overview] = useFloons(
    useShallow(({ floons }) => {
      const state = floons[floon]?.state;
      return [state?.workspace, state?.activity, state?.overview] as const;
    }),
  );
  return useMemo(
    () => agentsOf(floon, { workspace, activity, overview }).find((agent) => agent.pane === pane),
    [floon, pane, workspace, activity, overview],
  );
}

/**
 * The conversation in `pane` of `floon`, watched while the component
 * shows: `undefined` until floon told it, `null` if there is none.
 */
export function useConversation(floon: string, pane: PaneId): Conversation | null | undefined {
  useEffect(() => connection(floon)?.watchConversation(pane), [floon, pane]);
  return useFloons(({ floons }) => floons[floon]?.state.conversations[pane]);
}

/** Whether the paired floons were read, so that "none" means none. */
export function useLoaded(): boolean {
  return useFloons(({ loaded }) => loaded);
}

/** Whether `floon` takes files with prompts: from protocol revision 1 on. */
export function useTakesAttachments(floon: string): boolean {
  return useFloons(({ floons }) => (floons[floon]?.state.revision ?? 0) >= 1);
}

const NOT_YET: KeptFile = { failed: false };

/** A file that came with a prompt, on the phone. */
export interface KeptFile {
  /** Where it is once fetched. */
  uri?: string;
  /** floon no longer keeps it, or could not send it. */
  failed: boolean;
}

/** The file `id` of floon `floon`, fetched once `load` is true. */
export function useKeptFile(floon: string, id: string, load = true): KeptFile {
  // Which file it is about: a list reuses rows for others.
  const [file, setFile] = useState<KeptFile & { of?: string }>({ failed: false });
  const of = `${floon}\n${id}`;
  useEffect(() => {
    if (!load) return;
    let current = true;
    keptFile(floon, id).then(
      (kept) => current && setFile({ of, uri: kept.uri, failed: false }),
      () => current && setFile({ of, failed: true }),
    );
    return () => {
      current = false;
    };
  }, [floon, id, of, load]);
  return file.of === of ? file : NOT_YET;
}
