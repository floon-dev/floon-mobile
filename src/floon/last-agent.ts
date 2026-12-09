// The agent last opened, so that the app opens on it again.

import type { PaneId } from '@/protocol';

import { load, save } from './storage';

const KEY = 'last-agent';

export interface AgentAddress {
  floon: string;
  pane: PaneId;
}

let last: AgentAddress | undefined;

/** Remembers `agent` as the one open; kept between starts. */
export function rememberAgent(agent: AgentAddress) {
  if (last?.floon === agent.floon && last.pane === agent.pane) return;
  last = agent;
  void save(KEY, JSON.stringify(agent)).catch(() => {});
}

/** The agent open when the app last ran, if one was. */
export async function recallAgent(): Promise<AgentAddress | undefined> {
  try {
    const stored = await load(KEY);
    if (!stored) return undefined;
    const agent: unknown = JSON.parse(stored);
    if (
      typeof agent === 'object' &&
      agent !== null &&
      'floon' in agent &&
      'pane' in agent &&
      typeof agent.floon === 'string' &&
      typeof agent.pane === 'string'
    ) {
      return { floon: agent.floon, pane: agent.pane };
    }
  } catch {
    // Unreadable: as if none was open.
  }
  return undefined;
}
