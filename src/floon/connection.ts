// The app's side of the conversation with one floon: says hello, numbers
// requests, keeps track of which conversations screens watch, and feeds
// what floon sends into the store.

import type { Connect, Link } from '@/link/link';
import { type StreamEvents, Tunnel, type TunnelStream } from '@/link/tunnel';
import type { Attachment, Command, Launch, PaneId, ProjectId, PushAddress, ServerMessage } from '@/protocol';
import { PROTOCOL_VERSION } from '@/protocol';

import { newPane, panesOf } from './sessions';
import { type FloonState, initialState, keepConversations, reduce } from './state';
import type { Floon } from './store';

/** How long floon may take to send a file. */
const READ_WITHIN = 60_000;

/** How long floon may take to open a tab. */
const OPEN_WITHIN = 15_000;

/** The revision of floon's protocol that sends the saved sessions only on request (`watch_sessions`). */
const SESSIONS_ON_REQUEST = 2;

/** The revision of floon's protocol that reads a conversation's earlier entries (`read_earlier`). */
export const READS_EARLIER = 3;

/** The revision from which floon sends the images tools returned (`read_image`). */
export const READS_IMAGES = 4;

/** The revision from which floon sends notifications while the app is away (`notifications`). */
const NOTIFIES = 7;

/** How floon reaches the phone while the app is not open, and whether it is away now. */
export interface NotificationsSaid {
  push: PushAddress | null;
  away: boolean;
}

/** How long floon may take to refuse a prompt, an answer or a stop, if it does not say it took it (before revision 8). */
const REFUSE_WITHIN = 30_000;

/** The revision from which floon shares sessions with other people. */
export const SHARES = 10;

/**
 * How long floon may take to refuse what the user does about sharing: it
 * says only what it refuses (`taken` answers prompts, answers and stops).
 */
const SHARING_REFUSED_WITHIN = 5_000;

/** What the user tells floon about sharing: as the owner, or as a guest. */
export type SharingCommand = Extract<
  Command,
  {
    type:
      | 'share'
      | 'cancel_invite'
      | 'allow'
      | 'deny'
      | 'give_writing'
      | 'take_writing'
      | 'remove_guest'
      | 'stop_sharing'
      | 'share_web_app'
      | 'ask_to_write'
      | 'give_back_writing'
      | 'leave';
  }
>;

/** What the user answers a question with. */
export interface Reply {
  /** The options chosen: one, or several where the question takes them. */
  chosen: number[];
  /** The answer they wrote themselves, where the question takes one. */
  written?: string;
}

/** A request waiting for what answers it. */
interface Asked {
  /** Settles it if `message`, or the state it made, answers it. */
  hear(message: ServerMessage, state: FloonState): void;
  /** Settles it with floon's refusal. */
  refuse(error: Error): void;
}

/** Where a connection keeps what it learns of its floon: the app's store, or a test's. */
export interface FloonStore {
  /** Adds floon `id`, or renames it. */
  add(id: string, name: string): void;
  update(id: string, change: (state: FloonState) => FloonState): void;
  get(id: string): Floon | undefined;
}

/** Who the app is, as it says hello. */
export interface Client {
  name: string;
  version: string;
}

export class Connection {
  private readonly link: Link;
  /** The connections of the browser to the projects' web apps. */
  private readonly tunnel: Tunnel;
  private nextRequest = 1;
  /** How many screens watch each pane's conversation. */
  private readonly watched = new Map<PaneId, number>();
  /** The panes floon was last told to send the conversations of, since it said hello. */
  private toldWatched: string | undefined;
  /** Requests waiting for their answers, by id. */
  private readonly asked = new Map<number, Asked>();
  /** How many screens show the saved sessions. */
  private sessionsWatched = 0;
  /** What floon is told of notifications. */
  private notifications: NotificationsSaid = { push: null, away: false };

  constructor(
    readonly machine: string,
    name: string,
    connect: Connect,
    private readonly store: FloonStore,
    private readonly client: Client,
  ) {
    store.add(machine, name);
    this.tunnel = new Tunnel((message) => this.link.sendTunnel(message));
    this.link = connect({
      message: (message) => this.receive(message),
      tunnel: (message) => this.tunnel.receive(message),
      state: (link) => {
        store.update(machine, (state) => ({ ...state, link }));
        if (link === 'open') this.hello();
        // What floon has not answered yet, it never will: no request waits out its time.
        else this.giveUp();
      },
    });
  }

  /** Opens a connection of the browser to `project`'s web app. */
  openStream(project: ProjectId, key: string, events: StreamEvents): TunnelStream {
    return this.tunnel.open(project, key, events);
  }

  /**
   * Lets the pages of `project`'s web app reach `origin` too. Rejects with
   * what floon says if it refuses it, as for a database.
   */
  allowPreviewOrigin(project: ProjectId, origin: string): Promise<void> {
    return this.tell({ type: 'allow_preview_origin', project, origin });
  }

  /**
   * Writes a prompt to the agent in `pane` and sends it off, with the
   * files that come with it. Rejects with what floon says if it refuses it.
   */
  prompt(pane: PaneId, text: string, attachments: Attachment[] = []): Promise<void> {
    return this.tell({ type: 'prompt', pane, text, ...(attachments.length > 0 ? { attachments } : {}) });
  }

  /**
   * Answers the question `question` of the agent in `pane` with `reply`:
   * one option, or several, or an answer written, where it takes them,
   * which floons from revision 9 ask. Rejects with what floon says if it
   * refuses it.
   */
  answer(pane: PaneId, question: string, { chosen, written }: Reply): Promise<void> {
    const [option = 0] = chosen;
    return this.tell({
      type: 'answer',
      pane,
      question,
      option,
      // With a written answer, `option` counts for nothing.
      ...(chosen.length > (written ? 0 : 1) ? { chosen } : {}),
      ...(written ? { own_answer: written } : {}),
    });
  }

  /**
   * Tells floon `command` about sharing; what it did shows in what it sends
   * next. floon says only what it refuses of it: settles once it had the
   * time to, as `tell` does with floons that do not say they took it.
   * Rejects with what floon says if it refuses it.
   */
  shareCommand(command: SharingCommand): Promise<void> {
    return this.tell(command, SHARING_REFUSED_WITHIN);
  }

  /** Stops the turn of the agent in `pane`. Rejects with what floon says if it refuses it. */
  interrupt(pane: PaneId): Promise<void> {
    return this.tell({ type: 'interrupt', pane });
  }

  /** Opens a tab in `project` that runs `launch`, a new agent or a saved session continued: the pane it runs in. */
  openTab(project: ProjectId, launch: Launch): Promise<PaneId> {
    // floon names no pane: it is the one that appears in the project.
    const before = panesOf(this.state(), project);
    return this.ask(
      { type: 'create_tab', project, launch },
      OPEN_WITHIN,
      (_, state) => newPane(state, project, before),
      () => {
        throw new Error(`${this.name()} did not open it. Is the project still there?`);
      },
    );
  }

  /** Reads a file that came with a prompt, a `PromptFile` id: its content in base64. */
  readAttachment(file: string): Promise<string> {
    return this.ask(
      { type: 'read_attachment', file },
      READ_WITHIN,
      (message, _, request) =>
        'event' in message && message.event.type === 'attachment' && message.event.request === request
          ? message.event.data
          : undefined,
      () => {
        throw new Error(`${this.name()} did not send the file.`);
      },
    );
  }

  /**
   * Reads the entries of the conversation in `pane` before `before`, a
   * page of them, into the state. Rejects with what floon says if it
   * cannot, say as the agent moved on to another session.
   */
  readEarlier(pane: PaneId, session: string, before: string): Promise<void> {
    return this.ask(
      { type: 'read_earlier', pane, session, before },
      READ_WITHIN,
      (message, _, request) =>
        'event' in message && message.event.type === 'earlier' && message.event.request === request ? true : undefined,
      () => {
        throw new Error(`${this.name()} did not send them.`);
      },
    ).then(() => undefined);
  }

  /**
   * Reads image `index` of what the tool call `tool` returned in the
   * conversation of `pane`, on `session`: its type and data in base64.
   */
  readImage(pane: PaneId, session: string, tool: string, index: number): Promise<{ mediaType: string; data: string }> {
    return this.ask(
      { type: 'read_image', pane, session, tool, index },
      READ_WITHIN,
      (message, _, request) =>
        'event' in message && message.event.type === 'image' && message.event.request === request
          ? { mediaType: message.event.media_type, data: message.event.data }
          : undefined,
      () => {
        throw new Error(`${this.name()} did not send the image.`);
      },
    );
  }

  /** Watches the conversation in `pane` until the function returned is called. */
  watchConversation(pane: PaneId): () => void {
    this.watched.set(pane, (this.watched.get(pane) ?? 0) + 1);
    this.sendWatched();
    return () => {
      const count = (this.watched.get(pane) ?? 1) - 1;
      if (count > 0) this.watched.set(pane, count);
      else this.watched.delete(pane);
      this.sendWatched();
      this.store.update(this.machine, (state) => keepConversations(state, new Set(this.watched.keys())));
    };
  }

  /**
   * Watches the saved sessions until the function returned is called: floon
   * sends the long list, again whenever an agent works, only meanwhile.
   */
  watchSessions(): () => void {
    if (this.sessionsWatched++ === 0) this.sendSessionsWatched();
    return () => {
      if (--this.sessionsWatched === 0) this.sendSessionsWatched();
    };
  }

  /** Tells floon how it reaches the phone while the app is not open, and whether it is away now. */
  notify(notifications: NotificationsSaid) {
    this.notifications = notifications;
    this.sendNotifications();
  }

  close() {
    this.link.close();
    this.giveUp();
  }

  private hello() {
    const { name: client, version } = this.client;
    // The saved sessions only once asked for: floons before revision 2 send them always.
    this.link.send({ hello: { protocol: PROTOCOL_VERSION, client, version, sessions_on_request: true } });
    this.toldWatched = undefined;
    if (this.watched.size > 0) this.sendWatched();
  }

  private request(command: Command): number {
    const id = this.nextRequest++;
    this.link.send({ request: { id, command } });
    return id;
  }

  /**
   * Sends `command` and waits for what answers it: `answer` picks that from
   * every message floon sends and the state it made. Rejects with floon's
   * refusal; after `within` ms, settles with what `late` returns or throws.
   */
  private ask<T>(
    command: Command,
    within: number,
    answer: (message: ServerMessage, state: FloonState, request: number) => T | undefined,
    late: () => T,
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const request = this.request(command);
      const settle = (done: () => void) => {
        clearTimeout(timeout);
        this.asked.delete(request);
        done();
      };
      const timeout = setTimeout(
        () =>
          settle(() => {
            try {
              resolve(late());
            } catch (error) {
              reject(error);
            }
          }),
        within,
      );
      this.asked.set(request, {
        hear: (message, state) => {
          const answered = answer(message, state, request);
          if (answered !== undefined) settle(() => resolve(answered));
        },
        refuse: (error) => settle(() => reject(error)),
      });
    });
  }

  /**
   * Sends `command`: settles once floon says it took it, or, where it says
   * nothing, as floons before revision 8 do, once it had `within` ms to
   * refuse it.
   */
  private tell(command: Command, within = REFUSE_WITHIN): Promise<void> {
    return this.ask(
      command,
      within,
      (message, _, request) =>
        'event' in message && message.event.type === 'taken' && message.event.request === request ? true : undefined,
      () => undefined,
    ).then(() => undefined);
  }

  /** Fails every request still waiting, as the link is gone: it may not have reached floon; and ends the browser's connections. */
  private giveUp() {
    this.tunnel.lost();
    const error = new Error(`${this.name()} lost the connection. It may not have arrived.`);
    for (const asked of [...this.asked.values()]) asked.refuse(error);
  }

  /** What the user calls this floon. */
  private name(): string {
    return this.store.get(this.machine)?.name ?? 'The machine';
  }

  private state(): FloonState {
    return this.store.get(this.machine)?.state ?? initialState;
  }

  /** Tells floon whether the saved sessions are watched, if it knows to send them only then. */
  private sendSessionsWatched() {
    if ((this.state().revision ?? 0) < SESSIONS_ON_REQUEST) return;
    this.request({ type: 'watch_sessions', watch: this.sessionsWatched > 0 });
  }

  /** Tells floon of notifications, if it sends them. */
  private sendNotifications() {
    if ((this.state().revision ?? 0) < NOTIFIES) return;
    const { push, away } = this.notifications;
    this.link.send({ notifications: { away, ...(push ? { push } : {}) } });
  }

  /**
   * Tells floon the conversations watched, if they changed. A shared
   * session waiting for its agent is left out: floon refuses to send it,
   * and the whole request with it, and forgets it was watched; it is asked
   * for again once its agent runs.
   */
  private sendWatched() {
    const waiting = new Set(
      (this.state().shared ?? []).flatMap((session) => (session.waiting_for_agent ? [session.pane] : [])),
    );
    const panes = [...this.watched.keys()].filter((pane) => !waiting.has(pane));
    const told = JSON.stringify(panes);
    if (told === this.toldWatched) return;
    this.toldWatched = told;
    this.request({ type: 'watch_conversations', panes });
  }

  private receive(message: ServerMessage) {
    if ('event' in message && message.event.type === 'error' && message.event.request != null) {
      this.asked.get(message.event.request)?.refuse(new Error(message.event.message));
    }
    // A file goes to who asked for it, never into the state.
    if (!('event' in message && message.event.type === 'attachment')) {
      this.store.update(this.machine, (state) => reduce(state, message));
    }
    // Welcomed anew: floon knows its revision, and nothing is watched there yet.
    if ('welcome' in message) {
      if (this.sessionsWatched > 0) this.sendSessionsWatched();
      this.sendNotifications();
    }
    // A shared session's agent left or came back: what is watched follows.
    if ('event' in message && message.event.type === 'shared' && this.watched.size > 0) this.sendWatched();
    const state = this.state();
    for (const asked of [...this.asked.values()]) asked.hear(message, state);
  }
}
