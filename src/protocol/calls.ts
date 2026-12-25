// Calls of floon's methods, as JSON-RPC 2.0 has them: numbers requests,
// and gives each the answer that carries its number. Knows nothing of how
// messages travel, nor of what the methods do.

import type { ErrorCode, Events, Methods } from './generated';

export type Method = keyof Methods;
export type Params<M extends Method> = Methods[M]['params'];
export type Result<M extends Method> = Methods[M]['result'];

/** What floon tells the app without being asked just then. */
export type Notification = { [E in keyof Events]: { method: E; params: Events[E] } }[keyof Events];

/** A message to floon: a request, or without an `id` one it does not answer. */
export type ClientMessage = { [M in Method]: { jsonrpc: '2.0'; id?: number; method: M; params: Params<M> } }[Method];

/** A message from floon: the answer to a request, or something it tells. */
export type ServerMessage =
  | { jsonrpc: '2.0'; id: number | null; result: unknown }
  | { jsonrpc: '2.0'; id: number | null; error: RpcError }
  | ({ jsonrpc: '2.0' } & Notification);

interface RpcError {
  code: number;
  /** For people. */
  message: string;
  data?: { kind?: ErrorCode } & Record<string, unknown>;
}

/** What floon refused, in its words. */
export class Refused extends Error {
  /** What went wrong, for the app to react to; one this app does not know, of a later floon, as it is. */
  readonly kind: ErrorCode | undefined;
  readonly data: Record<string, unknown>;

  constructor({ message, data = {} }: RpcError) {
    super(message);
    this.name = 'Refused';
    this.kind = data.kind;
    this.data = data;
  }
}

/** A request waiting for its answer. */
interface Waiting {
  resolve(result: unknown): void;
  reject(error: Error): void;
}

export class Calls {
  private next = 1;
  private readonly waiting = new Map<number, Waiting>();

  constructor(private readonly send: (message: ClientMessage) => void) {}

  /** Calls `method`. Rejects with `Refused` where floon refuses it, and with `late` if it is not answered `within` ms. */
  call<M extends Method>(method: M, params: Params<M>, within: number, late: () => Error): Promise<Result<M>> {
    return new Promise((resolve, reject) => {
      const id = this.next++;
      const settle = () => {
        clearTimeout(timeout);
        this.waiting.delete(id);
      };
      const timeout = setTimeout(() => {
        settle();
        reject(late());
      }, within);
      this.waiting.set(id, {
        resolve(result) {
          settle();
          resolve(result as Result<M>);
        },
        reject(error) {
          settle();
          reject(error);
        },
      });
      this.send({ jsonrpc: '2.0', id, method, params } as ClientMessage);
    });
  }

  /** Has floon do `method` without an answer: what it changes shows, and one refused is asked for again anyway. */
  tell<M extends Method>(method: M, params: Params<M>) {
    this.send({ jsonrpc: '2.0', method, params } as ClientMessage);
  }

  /** Takes a message from floon: an answer goes to who asked; what it tells is returned. */
  receive(message: ServerMessage): Notification | undefined {
    if ('method' in message) return message;
    const waiting = message.id == null ? undefined : this.waiting.get(message.id);
    if ('error' in message) waiting?.reject(new Refused(message.error));
    else waiting?.resolve(message.result);
    return undefined;
  }

  /** Fails every request still waiting with `error`. */
  giveUp(error: Error) {
    for (const waiting of [...this.waiting.values()]) waiting.reject(error);
  }
}
