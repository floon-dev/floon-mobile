// What screens do with the floons: connect, pair, rename and remove them;
// write to agents, answer and stop them, start them; share them and work
// in what others share; and fetch the files that came with prompts. Each
// looks the connection up when it acts, so that it never holds one gone.

import {
  type AgentKind,
  type AgentModels,
  type AskId,
  type Attachment,
  type InviteId,
  type Launch,
  type Method,
  type PaneId,
  type Params,
  type PersonId,
  type ProjectId,
  Refused,
  type SessionWork,
} from '@/protocol';

import { forget, leaveLater, openConnection } from './connections';
import { EVERY } from './leaving';
import { paneWithSession } from './sessions';
import { useFloons } from './store';

export { connectAll, forget as removeMachine, rename as renameMachine } from './connections';
export { type Browser, openBrowser } from './browser';
export { keptFile, toolImage } from './kept-files';
export { type Invite, pair, type Pairing, readInvite } from './pair';

/** What the user answers a question with. */
export interface Reply {
  /** The options chosen: one, or several where the question takes them. */
  chosen: number[];
  /** The answer they wrote themselves, where the question takes one. */
  written?: string;
}

/** Has `machine` do `method`. Rejects if it is not connected, or with what floon says if it refuses it. */
async function tell<M extends Method>(machine: string, method: M, params: Params<M>): Promise<void> {
  await openConnection(machine).call(method, params);
}

/** Reads a page of the entries before `before` of the conversation in `pane`, into what the app knows of it. */
export async function readEarlier(machine: string, pane: PaneId, session: string, before: string): Promise<void> {
  await openConnection(machine).readEarlier(pane, session, before);
}

/** Writes a prompt to the agent in `pane` on `machine` and sends it off, with the files that come with it. */
export function prompt(machine: string, pane: PaneId, text: string, attachments: Attachment[]): Promise<void> {
  return tell(machine, 'agent.prompt', { pane, text, ...(attachments.length > 0 ? { attachments } : {}) });
}

/** Answers the question `question` of the agent in `pane` on `machine` with `reply`. */
export function answer(machine: string, pane: PaneId, question: string, { chosen, written }: Reply): Promise<void> {
  return tell(machine, 'agent.answer', { pane, question, chosen, ...(written ? { own_answer: written } : {}) });
}

/** Stops the turn of the agent in `pane` on `machine`. */
export function interrupt(machine: string, pane: PaneId): Promise<void> {
  return tell(machine, 'agent.interrupt', { pane });
}

/** What the agent did in `session` of `project`: when it worked, and with which tokens. */
export function readWork(machine: string, agent: AgentKind, project: ProjectId, session: string): Promise<SessionWork> {
  return openConnection(machine).call('agent.read_work', { agent, project, session });
}

/** Closes the pane of the agent in `pane`, as closing it at the computer does: the agent stops, its session stays. */
export function closeAgent(machine: string, pane: PaneId): Promise<void> {
  return tell(machine, 'pane.close', { pane });
}

/**
 * The models the agent in `pane` offers, with their efforts, and the one
 * its session uses; none where its floon cannot tell yet.
 */
export async function agentModels(machine: string, pane: PaneId): Promise<AgentModels | undefined> {
  try {
    return await openConnection(machine).call('agent.models', { pane });
  } catch (error) {
    if (error instanceof Refused && error.kind === 'method_not_found') return undefined;
    throw error;
  }
}

/**
 * Has the agent in `pane` go on with `model` and `effort`. Rejects with
 * `needs_confirmation` where it would read the whole conversation again,
 * until `confirmed`.
 */
export function setModel(
  machine: string,
  pane: PaneId,
  model: string,
  effort: string | undefined,
  confirmed: boolean,
): Promise<void> {
  return tell(machine, 'agent.set_model', {
    pane,
    model,
    ...(effort ? { effort } : {}),
    ...(confirmed ? { confirmed } : {}),
  });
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
export function allowOrigin(machine: string, project: ProjectId, origin: string): Promise<void> {
  return tell(machine, 'project.allow_preview_origin', { project, origin });
}

/** Opens an invite to the session in `pane`, or keeps the open one longer. */
export function share(machine: string, pane: PaneId): Promise<void> {
  return tell(machine, 'sharing.invite', { pane });
}

/** Closes the invite `invite`: its link lets no one in any more. */
export function cancelInvite(machine: string, invite: InviteId): Promise<void> {
  return tell(machine, 'sharing.cancel_invite', { invite });
}

/** Lets in who asks to join, or lets them write; or not. */
export function answerAsk(machine: string, ask: AskId, allow: boolean): Promise<void> {
  return tell(machine, allow ? 'sharing.allow' : 'sharing.deny', { ask });
}

/** Lets `person` write in the session in `pane`; whoever wrote reads again. */
export function giveWriting(machine: string, pane: PaneId, person: PersonId): Promise<void> {
  return tell(machine, 'sharing.give_writing', { pane, person });
}

/** Takes writing in the session in `pane` back from the guest who has it. */
export function takeWriting(machine: string, pane: PaneId): Promise<void> {
  return tell(machine, 'sharing.take_writing', { pane });
}

/** Removes `person` from the session in `pane`. */
export function removeGuest(machine: string, pane: PaneId, person: PersonId): Promise<void> {
  return tell(machine, 'sharing.remove_guest', { pane, person });
}

/** Ends sharing the session in `pane`: every guest is out, every invite closed. */
export function stopSharing(machine: string, pane: PaneId): Promise<void> {
  return tell(machine, 'sharing.stop', { pane });
}

/** Lets the guests of `pane` open its project's web app, or not. */
export function shareWebApp(machine: string, pane: PaneId, shared: boolean): Promise<void> {
  return tell(machine, 'sharing.share_web_app', { pane, shared });
}

/** As a guest, asks the owner to write in the session in `pane`. */
export function askToWrite(machine: string, pane: PaneId): Promise<void> {
  return tell(machine, 'sharing.ask_to_write', { pane });
}

/** As a guest, gives writing in the session in `pane` back to the owner. */
export function giveBackWriting(machine: string, pane: PaneId): Promise<void> {
  return tell(machine, 'sharing.give_back_writing', { pane });
}

/**
 * As a guest, leaves the session in `pane`. Left with no session, floon
 * ends the connection, which may come before its answer: gone from the
 * sessions shared with the user, it is left.
 */
export async function leave(machine: string, pane: PaneId): Promise<void> {
  // Away, it is told once it is back.
  if (useFloons.getState().floons[machine]?.state.link !== 'open') return leaveLater(machine, pane);
  try {
    await tell(machine, 'sharing.leave', { pane });
  } catch (error) {
    const shared = useFloons.getState().floons[machine]?.state.shared;
    if (shared?.some((session) => session.pane === pane)) throw error;
  }
}

/**
 * Leaves every session shared from someone else's `machine`, where it is
 * connected, and forgets it. Rejects with what it refused, if it refused
 * to let the user leave one: kept then, with what is still shared.
 */
export async function leaveMachine(machine: string): Promise<void> {
  const floon = useFloons.getState().floons[machine];
  const panes = floon?.state.shared?.map((session) => session.pane) ?? [];
  // Away, it is told once it is back; and kept till then, out of sight.
  // Which sessions it shares is not known after a restart: every one.
  if (floon && floon.state.link !== 'open') {
    for (const pane of panes.length > 0 ? panes : [EVERY]) await leaveLater(machine, pane);
    return;
  }
  const left = await Promise.allSettled(panes.map((pane) => leave(machine, pane)));
  const refused = left.find((each) => each.status === 'rejected');
  if (refused) throw refused.reason;
  await forget(machine);
}
