// Reopening the agent that was open when the app last ran, once its
// machine shows it again.

import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { useAgents, useMachines } from '@/floon/hooks';
import { type AgentAddress, recallAgent } from '@/phone/last-agent';

/** How long the app waits for the last agent once its machine is connected. */
const SHOWS_WITHIN = 3000;

/**
 * Opens the agent open when the app last ran, if its machine still runs it.
 * The overview shows when the app opens, and only then: it looks once.
 */
export function useRestore() {
  const [last, setLast] = useState<AgentAddress | null | undefined>(undefined);
  const restored = useRef(false);
  const agents = useAgents();
  const machines = useMachines();
  useEffect(() => {
    void recallAgent().then((agent) => setLast(agent ?? null));
  }, []);
  const machine = last ? machines.find((each) => each.id === last.machine) : undefined;
  const connected = machine?.link === 'open';
  const shown = !!last && agents.some((agent) => agent.machine === last.machine && agent.pane === last.pane);
  useEffect(() => {
    if (restored.current || last === undefined) return;
    if (last && shown) {
      restored.current = true;
      router.navigate({ pathname: '/agent/[machine]/[pane]', params: { machine: last.machine, pane: last.pane } });
    } else if (!last || !machine) {
      restored.current = true;
    } else if (connected) {
      // Connected, and not shown yet: it may still come, a moment later.
      const timer = setTimeout(() => (restored.current = true), SHOWS_WITHIN);
      return () => clearTimeout(timer);
    }
  }, [last, shown, machine, connected]);
}
