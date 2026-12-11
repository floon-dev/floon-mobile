// What screens do with the floons: connect, pair, rename and remove them;
// write to agents, answer and stop them, start them; and fetch the files
// that came with prompts. Each looks the connection up when it acts, so
// that it never holds one gone.

import type { Attachment, Launch, PaneId, ProjectId } from '@/protocol';

import { openConnection } from './connections';
import { allowing, previewOf } from './preview';
import { paneWithSession } from './sessions';
import { useFloons } from './store';

export { connectAll, forget as removeMachine, rename as renameMachine } from './connections';
export { type Browser, openBrowser } from './browser';
export { keptFile, toolImage } from './kept-files';
export { pair, type Pairing, readInvite } from './pair';

/** Reads a page of the entries before `before` of the conversation in `pane`, into what the app knows of it. */
export async function readEarlier(machine: string, pane: PaneId, session: string, before: string): Promise<void> {
  await openConnection(machine).readEarlier(pane, session, before);
}

/** Writes a prompt to the agent in `pane` on `machine`. Rejects with what floon says if it refuses it. */
export async function prompt(machine: string, pane: PaneId, text: string, attachments: Attachment[]): Promise<void> {
  await openConnection(machine).prompt(pane, text, attachments);
}

/** Answers the question `question` of the agent in `pane` on `machine` with `option`. Rejects if it is not connected, or with what floon says if it refuses it. */
export async function answer(machine: string, pane: PaneId, question: string, option: number): Promise<void> {
  await openConnection(machine).answer(pane, question, option);
}

/** Stops the turn of the agent in `pane` on `machine`. Rejects if it is not connected, or with what floon says if it refuses it. */
export async function interrupt(machine: string, pane: PaneId): Promise<void> {
  await openConnection(machine).interrupt(pane);
}

/** Runs `launch` in `project` on `machine`, a new agent or a saved session continued: the pane it runs in. */
export async function startAgent(machine: string, project: ProjectId, launch: Launch): Promise<PaneId> {
  const link = openConnection(machine);
  // A session open in a pane already continues there.
  if (launch.type === 'resume') {
    const open = paneWithSession(useFloons.getState().floons[machine]?.state ?? {}, launch.agent, launch.id);
    if (open) return open;
  }
  return link.openTab(project, launch);
}

/** Lets `project`'s web app on `machine` reach `origin` too, as its pages tried to. */
export async function allowOrigin(machine: string, project: ProjectId, origin: string): Promise<void> {
  const preview = previewOf(useFloons.getState().floons[machine]?.state ?? {}, project);
  if (!preview) return;
  await openConnection(machine).setPreview(project, allowing(preview, origin));
}
