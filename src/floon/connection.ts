// The app's side of the conversation with one floon: says hello, numbers
// requests, keeps track of which conversations screens watch, and feeds
// what floon sends into the store.

import Constants from 'expo-constants';

import type { Connect, Link } from '@/link/link';
import type { Attachment, Command, ErrorCode, Launch, PaneId, ProjectId, ServerMessage } from '@/protocol';
import { PROTOCOL_VERSION } from '@/protocol';

import { keepConversations, reduce } from './state';
import { addFloon, updateFloon } from './store';

/** A request floon could not do. */
export interface Failure {
  floon: string;
  /** The request it answers, where floon says. */
  request?: number;
  code: ErrorCode;
  message: string;
}

type Listener = (failure: Failure) => void;

/** How long floon may take to send a file. */
const READ_WITHIN = 60_000;

interface Reading {
  resolve(data: string): void;
  reject(error: Error): void;
}

export class Connection {
  private readonly link: Link;
  private nextRequest = 1;
  /** How many screens watch each pane's conversation. */
  private readonly watched = new Map<PaneId, number>();
  private readonly failures = new Set<Listener>();
  /** Files asked for, by request. */
  private readonly reading = new Map<number, Reading>();

  constructor(
    readonly floon: string,
    name: string,
    connect: Connect,
  ) {
    addFloon(floon, name);
    this.link = connect({
      message: (message) => this.receive(message),
      state: (link) => {
        updateFloon(floon, (state) => ({ ...state, link }));
        if (link === 'open') this.hello();
      },
    });
  }

  /**
   * Writes a prompt to the agent in `pane` and sends it off, with the
   * files that come with it; floon takes those from revision 1 on.
   * Returns the request's id, which a failure names.
   */
  prompt(pane: PaneId, text: string, attachments: Attachment[] = []): number {
    return this.request({ type: 'prompt', pane, text, ...(attachments.length > 0 ? { attachments } : {}) });
  }

  /** Answers the question `question` of the agent in `pane`. */
  answer(pane: PaneId, question: string, option: number) {
    this.request({ type: 'answer', pane, question, option });
  }

  /** Stops the turn of the agent in `pane`. */
  interrupt(pane: PaneId) {
    this.request({ type: 'interrupt', pane });
  }

  /** Opens a tab in `project` that runs `launch`: a new agent, or a saved session continued. Returns the request's number. */
  createTab(project: ProjectId, launch: Launch): number {
    return this.request({ type: 'create_tab', project, launch });
  }

  /** Reads a file that came with a prompt, a `PromptFile` id: its content in base64. */
  readAttachment(file: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const request = this.request({ type: 'read_attachment', file });
      const timeout = setTimeout(() => {
        this.reading.delete(request);
        reject(new Error('floon did not send the file.'));
      }, READ_WITHIN);
      const done = () => {
        clearTimeout(timeout);
        this.reading.delete(request);
      };
      this.reading.set(request, {
        resolve: (data) => (done(), resolve(data)),
        reject: (error) => (done(), reject(error)),
      });
    });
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
      updateFloon(this.floon, (state) => keepConversations(state, new Set(this.watched.keys())));
    };
  }

  /** Calls `listener` with every request floon could not do. */
  onFailure(listener: Listener): () => void {
    this.failures.add(listener);
    return () => this.failures.delete(listener);
  }

  close() {
    this.link.close();
  }

  private hello() {
    const version = Constants.expoConfig?.version ?? '0.0.0';
    this.link.send({ hello: { protocol: PROTOCOL_VERSION, client: 'floon-mobile', version } });
    if (this.watched.size > 0) this.sendWatched();
  }

  private request(command: Command): number {
    const id = this.nextRequest++;
    this.link.send({ request: { id, command } });
    return id;
  }

  private sendWatched() {
    this.request({ type: 'watch_conversations', panes: [...this.watched.keys()] });
  }

  private receive(message: ServerMessage) {
    if ('event' in message && message.event.type === 'attachment') {
      // A file goes to who asked for it, never into the state.
      this.reading.get(message.event.request)?.resolve(message.event.data);
      return;
    }
    if ('event' in message && message.event.type === 'error') {
      const { code, message: text, request } = message.event;
      if (request != null) this.reading.get(request)?.reject(new Error(text));
      for (const listener of this.failures)
        listener({ floon: this.floon, code, message: text, request: request ?? undefined });
    }
    updateFloon(this.floon, (state) => reduce(state, message));
  }
}
