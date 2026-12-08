// What screens read of the floons, each subscribed to only what it shows.

import { useEffect, useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';

import type { Conversation, PaneId } from '@/protocol';

import { type Agent, type AgentSources, agentsOf } from './agents';
import { connection } from './connections';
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
