// The app's side of the conversation with one floon: says hello, numbers
// requests, keeps track of which conversations screens watch, and feeds
// what floon sends into the store.

import Constants from 'expo-constants';

import type { Connect, Link } from '@/link/link';
import type { Command, ErrorCode, PaneId, ServerMessage } from '@/protocol';
import { PROTOCOL_VERSION } from '@/protocol';

import { keepConversations, reduce } from './state';
import { addFloon, updateFloon } from './store';

/** A request floon could not do. */
export interface Failure {
  floon: string;
  code: ErrorCode;
  message: string;
}

type Listener = (failure: Failure) => void;

export class Connection {
  private readonly link: Link;
  private nextRequest = 1;
  /** How many screens watch each pane's conversation. */
  private readonly watched = new Map<PaneId, number>();
  private readonly failures = new Set<Listener>();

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

  /** Writes a prompt to the agent in `pane` and sends it off. */
  prompt(pane: PaneId, text: string) {
    this.request({ type: 'prompt', pane, text });
  }

  /** Answers the question `question` of the agent in `pane`. */
  answer(pane: PaneId, question: string, option: number) {
    this.request({ type: 'answer', pane, question, option });
  }

  /** Stops the turn of the agent in `pane`. */
  interrupt(pane: PaneId) {
    this.request({ type: 'interrupt', pane });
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

  private request(command: Command) {
    this.link.send({ request: { id: this.nextRequest++, command } });
  }

  private sendWatched() {
    this.request({ type: 'watch_conversations', panes: [...this.watched.keys()] });
  }

  private receive(message: ServerMessage) {
    if ('event' in message && message.event.type === 'error') {
      const { code, message: text } = message.event;
      for (const listener of this.failures) listener({ floon: this.floon, code, message: text });
    }
    updateFloon(this.floon, (state) => reduce(state, message));
  }
}
