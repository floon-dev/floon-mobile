// The app's side of the conversation with one floon: says hello, numbers
// requests, keeps track of which conversations screens watch, and feeds
// what floon sends into the store.

import type { Connect, Link } from '@/link/link';
import type { Attachment, Command, Launch, PaneId, ProjectId, ServerMessage } from '@/protocol';
import { PROTOCOL_VERSION } from '@/protocol';

import { newPane, panesOf } from './sessions';
import { type FloonState, initialState, keepConversations, reduce } from './state';
import type { Floon } from './store';

/** How long floon may take to send a file. */
const READ_WITHIN = 60_000;

/** How long floon may take to open a tab. */
const OPEN_WITHIN = 15_000;

/** How long floon may take to refuse a prompt, an answer or a stop. */
const REFUSE_WITHIN = 30_000;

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
  private nextRequest = 1;
  /** How many screens watch each pane's conversation. */
  private readonly watched = new Map<PaneId, number>();
  /** Requests waiting for their answers, by id. */
  private readonly asked = new Map<number, Asked>();

  constructor(
    readonly machine: string,
    name: string,
    connect: Connect,
    private readonly store: FloonStore,
    private readonly client: Client,
  ) {
    store.add(machine, name);
    this.link = connect({
      message: (message) => this.receive(message),
      state: (link) => {
        store.update(machine, (state) => ({ ...state, link }));
        if (link === 'open') this.hello();
        // What floon has not answered yet, it never will: no request waits out its time.
        else this.giveUp();
      },
    });
  }

  /**
   * Writes a prompt to the agent in `pane` and sends it off, with the
   * files that come with it. Rejects with what floon says if it refuses it.
   */
  prompt(pane: PaneId, text: string, attachments: Attachment[] = []): Promise<void> {
    return this.tell({ type: 'prompt', pane, text, ...(attachments.length > 0 ? { attachments } : {}) });
  }

  /** Answers the question `question` of the agent in `pane`. Rejects with what floon says if it refuses it. */
  answer(pane: PaneId, question: string, option: number): Promise<void> {
    return this.tell({ type: 'answer', pane, question, option });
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

  close() {
    this.link.close();
    this.giveUp();
  }

  private hello() {
    const { name: client, version } = this.client;
    this.link.send({ hello: { protocol: PROTOCOL_VERSION, client, version } });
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

  /** Sends `command`, of which floon says nothing if it takes it: settles once it had the time to refuse it. */
  private tell(command: Command): Promise<void> {
    return this.ask(
      command,
      REFUSE_WITHIN,
      () => undefined,
      () => undefined,
    );
  }

  /** Fails every request still waiting, as the link is gone: it may not have reached floon. */
  private giveUp() {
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

  private sendWatched() {
    this.request({ type: 'watch_conversations', panes: [...this.watched.keys()] });
  }

  private receive(message: ServerMessage) {
    if ('event' in message && message.event.type === 'error' && message.event.request != null) {
      this.asked.get(message.event.request)?.refuse(new Error(message.event.message));
    }
    // A file goes to who asked for it, never into the state.
    if (!('event' in message && message.event.type === 'attachment')) {
      this.store.update(this.machine, (state) => reduce(state, message));
    }
    const state = this.state();
    for (const asked of [...this.asked.values()]) asked.hear(message, state);
  }
}
