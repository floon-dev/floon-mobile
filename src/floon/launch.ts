// Starting an agent from the app: a new one, or a session an agent saved,
// continued. floon opens a tab for it; the app learns which by the pane
// that appears in the project.

import type { Launch, PaneId, ProjectId } from '@/protocol';

import { connection } from './connections';
import { newPane, paneWithSession, panesOf } from './sessions';
import { useFloons } from './store';

/** How long floon may take to open the tab. */
const OPEN_WITHIN = 15_000;

/** Runs `launch` in `project` of floon `floon`; the pane it runs in. */
export function launchIn(floon: string, project: ProjectId, launch: Launch): Promise<PaneId> {
  const link = connection(floon);
  const state = () => useFloons.getState().floons[floon]?.state;
  if (!link || state()?.link !== 'open') return Promise.reject(new Error('floon is not connected.'));
  // A session open in a pane already continues there.
  if (launch.type === 'resume') {
    const open = paneWithSession(state() ?? {}, launch.agent, launch.id);
    if (open) return Promise.resolve(open);
  }
  const before = panesOf(state() ?? {}, project);
  return new Promise((resolve, reject) => {
    const stop = () => {
      clearTimeout(timeout);
      unsubscribe();
      stopFailures();
    };
    const timeout = setTimeout(() => {
      stop();
      reject(new Error('floon did not open it. Is the project still there?'));
    }, OPEN_WITHIN);
    const unsubscribe = useFloons.subscribe(({ floons }) => {
      const pane = newPane(floons[floon]?.state ?? {}, project, before);
      if (!pane) return;
      stop();
      resolve(pane);
    });
    let request: number | undefined;
    const stopFailures = link.onFailure((failure) => {
      if (failure.request !== request) return;
      stop();
      reject(new Error(failure.message));
    });
    request = link.createTab(project, launch);
  });
}
