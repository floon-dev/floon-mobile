// The agent last opened, so that the app opens on it again.

import type { PaneId } from '@/protocol';

import { load, save } from './storage';

const KEY = 'last-agent';

export interface AgentAddress {
  machine: string;
  pane: PaneId;
}

let last: AgentAddress | undefined;

/** Remembers `agent` as the one open; kept between starts. */
export function rememberAgent(agent: AgentAddress) {
  if (last?.machine === agent.machine && last.pane === agent.pane) return;
  last = agent;
  void save(KEY, JSON.stringify(agent)).catch(() => {});
}

/** The agent open when the app last ran, if one was. */
export async function recallAgent(): Promise<AgentAddress | undefined> {
  try {
    const stored = await load(KEY);
    if (!stored) return undefined;
    const agent = JSON.parse(stored) as { machine?: unknown; floon?: unknown; pane?: unknown } | null;
    // Kept under `floon` by earlier versions.
    const machine = agent?.machine ?? agent?.floon;
    if (typeof machine === 'string' && typeof agent?.pane === 'string') return { machine, pane: agent.pane };
  } catch {
    // Unreadable: as if none was open.
  }
  return undefined;
}
