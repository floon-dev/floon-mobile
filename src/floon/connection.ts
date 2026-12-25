// The app's side of the conversation with one floon: says who it is, makes
// its calls, keeps track of what screens watch, and feeds what floon tells
// into the store.

import type { Connect, Link } from '@/link/link';
import { type StreamEvents, Tunnel, type TunnelStream } from '@/link/tunnel';
import {
  Calls,
  type Launch,
  type Method,
  type PaneId,
  type Params,
  type Program,
  type ProjectId,
  PROTOCOL_VERSION,
  type PushAddress,
  Refused,
  type Result,
  type ServerMessage,
  type Topic,
} from '@/protocol';

import { type FloonState, initialized, initialState, keepConversations, reduce, withEarlier } from './state';
import type { Floon } from './store';

/** How long floon may take to answer, a file over a slow network included. */
const ANSWERS_WITHIN = 60_000;

/** What floon tells the app as long as it is connected; to a guest only what they have the right to. */
const FOLLOWED: Topic[] = [
  'workspace.changed',
  'workspace.activity',
  'workspace.overview',
  'sharing.changed',
  'sharing.unshared',
];

/** How floon reaches the phone while the app is not open, and whether it is away now. */
export interface NotificationsSaid {
  push: PushAddress | null;
  away: boolean;
}

/** Where a connection keeps what it learns of its floon: the app's store, or a test's. */
export interface FloonStore {
  /** Adds floon `id`, or renames it. */
  add(id: string, name: string): void;
  update(id: string, change: (state: FloonState) => FloonState): void;
  get(id: string): Floon | undefined;
}

export class Connection {
  private readonly link: Link;
  private readonly calls = new Calls((message) => this.link.send(message));
  /** The connections of the browser to the projects' web apps. */
  private readonly tunnel: Tunnel;
  /** How many screens watch each pane's conversation. */
  private readonly watched = new Map<PaneId, number>();
  /** The panes floon was last told to send the conversations of, on the link open now. */
  private toldWatched: string | undefined;
  /** How many screens show the saved sessions. */
  private sessionsWatched = 0;
  /** What floon is told of notifications. */
  private notifications: NotificationsSaid = { push: null, away: false };

  constructor(
    readonly machine: string,
    name: string,
    connect: Connect,
    private readonly store: FloonStore,
    private readonly client: Program,
  ) {
    store.add(machine, name);
    this.tunnel = new Tunnel((message) => this.link.sendTunnel(message));
    this.link = connect({
      message: (message) => this.receive(message),
      tunnel: (message) => this.tunnel.receive(message),
      state: (link) => {
        store.update(machine, (state) => ({ ...state, link }));
        if (link === 'open') this.begin();
        // What floon has not answered yet, it never will: no call waits out its time.
        else this.giveUp();
      },
    });
  }

  /**
   * Calls `method` of floon's protocol: its result, once floon did it.
   * Rejects with what floon says if it refuses it, and once the link is lost.
   */
  call<M extends Method>(method: M, params: Params<M>): Promise<Result<M>> {
    return this.calls.call(method, params, ANSWERS_WITHIN, () => new Error(`${this.name()} did not answer.`));
  }

  /** Opens a connection of the browser to `project`'s web app. */
  openStream(project: ProjectId, key: string, events: StreamEvents): TunnelStream {
    return this.tunnel.open(project, key, events);
  }

  /** Opens a tab in `project` that runs `launch`, a new agent or a saved session continued: the pane it runs in. */
  async openTab(project: ProjectId, launch: Launch): Promise<PaneId> {
    const { pane } = await this.call('tab.create', { project, launch });
    if (!pane) throw new Error(`${this.name()} opened no terminal.`);
    return pane;
  }

  /**
   * Reads the entries of the conversation in `pane` before `before`, a
   * page of them, into the state. Rejects with what floon says if it
   * cannot, say as the agent moved on to another session.
   */
  async readEarlier(pane: PaneId, session: string, before: string): Promise<void> {
    const page = await this.call('agent.read_earlier', { pane, session, before });
    this.store.update(this.machine, (state) => withEarlier(state, pane, session, page));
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
    if (this.sessionsWatched++ === 0) this.subscribe();
    return () => {
      if (--this.sessionsWatched === 0) this.subscribe();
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

  /** Starts over on a link just opened: floon knows nothing of the one before. All at once, without waiting for answers. */
  private begin() {
    this.call('initialize', { protocol: PROTOCOL_VERSION, client: this.client }).then(
      (floon) => this.store.update(this.machine, (state) => initialized(state, floon)),
      (error: Error) => {
        // Not where the link was lost meanwhile: it starts over.
        if (error instanceof Refused) console.warn(`${this.name()} did not let the app in: ${error.message}`);
      },
    );
    this.subscribe();
    this.sendNotifications();
    this.toldWatched = undefined;
    if (this.watched.size > 0) this.sendWatched();
  }

  /** Chooses what floon tells the app: the saved sessions only while they show. */
  private subscribe() {
    if (this.state().link !== 'open') return;
    this.calls.tell('events.subscribe', {
      events: this.sessionsWatched > 0 ? [...FOLLOWED, 'agent.sessions'] : FOLLOWED,
    });
  }

  private sendNotifications() {
    if (this.state().link !== 'open') return;
    const { push, away } = this.notifications;
    this.calls.tell('notifications.set', { away, ...(push ? { push } : {}) });
  }

  /**
   * Tells floon the conversations watched, if they changed. A shared
   * session waiting for its agent is left out: floon refuses to send it,
   * and the whole request with it, and forgets it was watched; it is asked
   * for again once its agent runs.
   */
  private sendWatched() {
    if (this.state().link !== 'open') return;
    const waiting = new Set(
      (this.state().shared ?? []).flatMap((session) => (session.waiting_for_agent ? [session.pane] : [])),
    );
    const panes = [...this.watched.keys()].filter((pane) => !waiting.has(pane));
    const told = JSON.stringify(panes);
    if (told === this.toldWatched) return;
    this.toldWatched = told;
    this.calls.tell('agent.watch', { panes });
  }

  /** Fails every call still waiting, as the link is gone: it may not have reached floon; and ends the browser's connections. */
  private giveUp() {
    this.tunnel.lost();
    this.calls.giveUp(new Error(`${this.name()} lost the connection. It may not have arrived.`));
  }

  /** What the user calls this floon. */
  private name(): string {
    return this.store.get(this.machine)?.name ?? 'The machine';
  }

  private state(): FloonState {
    return this.store.get(this.machine)?.state ?? initialState;
  }

  private receive(message: ServerMessage) {
    const told = this.calls.receive(message);
    if (!told) return;
    this.store.update(this.machine, (state) => reduce(state, told));
    // A shared session's agent left or came back: what is watched follows.
    if (told.method === 'sharing.shared' && this.watched.size > 0) this.sendWatched();
  }
}
