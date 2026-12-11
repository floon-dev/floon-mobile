// The connections of the app's browser to a project's web app, carried in
// the channel to floon next to the protocol's messages, as floon's
// tunnel reads them (crates/remote/src/tunnel.rs). A message of the
// tunnel starts with a zero byte, which no JSON message does, then what
// it does, the stream's number (4 bytes, big-endian), and what it
// carries. Each side may send WINDOW bytes of a stream, and as much more
// as the other grants with credit, once it handed on what it got.

import { utf8 } from './bytes';

/** The first byte of a tunnel's message. */
export const MARK = 0;

/** The most bytes one data message carries. */
export const MAX_DATA = 32 * 1024;

/** What each side may send of a stream before it is granted more. */
export const WINDOW = 256 * 1024;

/** What a tunnel's message does. */
export const Op = { open: 1, data: 2, credit: 3, end: 4, reset: 5 } as const;
type Operation = (typeof Op)[keyof typeof Op];

/** A tunnel's message. */
export function tunnelMessage(op: Operation, stream: number, payload: Uint8Array = new Uint8Array()): Uint8Array {
  const message = new Uint8Array(6 + payload.length);
  message[0] = MARK;
  message[1] = op;
  new DataView(message.buffer).setUint32(2, stream);
  message.set(payload, 6);
  return message;
}

/** A tunnel's message read; null if it is none. */
export function readTunnel(message: Uint8Array): { op: Operation; stream: number; payload: Uint8Array } | null {
  if (message.length < 6 || message[0] !== MARK) return null;
  const op = message[1] as Operation;
  if (op < Op.open || op > Op.reset) return null;
  const stream = new DataView(message.buffer, message.byteOffset, message.byteLength).getUint32(2);
  return { op, stream, payload: message.subarray(6) };
}

/** What a stream hears from floon. */
export interface StreamEvents {
  data(bytes: Uint8Array): void;
  /** floon takes `bytes` more: at the start, WINDOW. */
  credit(bytes: number): void;
  /** floon sends no more. */
  end(): void;
  /** The stream is over, both ways: floon ended it, or the link is gone. */
  reset(): void;
}

/** The streams of the app's browser on the link to one floon. */
export class Tunnel {
  private next = 1;
  private readonly streams = new Map<number, { events: StreamEvents; stream: TunnelStream }>();

  constructor(private readonly send: (message: Uint8Array) => void) {}

  /** Opens a stream to `project`'s web app. */
  /**
   * Opens a stream for a connection of the browser showing `project`'s web
   * app, which proves itself with `key`: floon serves only its requests
   * that carry it.
   */
  open(project: string, key: string, events: StreamEvents): TunnelStream {
    const id = this.next;
    this.next = this.next >= 0xffff_ffff ? 1 : this.next + 1;
    const stream = new TunnelStream(id, this.send, () => this.streams.delete(id));
    this.streams.set(id, { events, stream });
    this.send(tunnelMessage(Op.open, id, utf8(`${project} ${key}`)));
    events.credit(WINDOW);
    return stream;
  }

  /** Takes a message of floon's that starts with MARK. */
  receive(message: Uint8Array) {
    const read = readTunnel(message);
    const open = read && this.streams.get(read.stream);
    if (!read || !open) return;
    const { events, stream } = open;
    switch (read.op) {
      case Op.data:
        return events.data(read.payload);
      case Op.credit:
        if (read.payload.length === 4)
          events.credit(new DataView(read.payload.buffer, read.payload.byteOffset).getUint32(0));
        return;
      case Op.end:
        stream.theyEnded();
        return events.end();
      case Op.reset:
        this.streams.delete(read.stream);
        return events.reset();
    }
  }

  /** The link is gone, and every stream with it. */
  lost() {
    const open = [...this.streams.values()];
    this.streams.clear();
    for (const { events } of open) events.reset();
  }
}

/** One stream: what the app sends floon on it. */
export class TunnelStream {
  private weEnded = false;
  private floonEnded = false;

  constructor(
    readonly id: number,
    private readonly send: (message: Uint8Array) => void,
    private readonly over: () => void,
  ) {}

  /** Sends `bytes`, as far as floon granted. */
  write(bytes: Uint8Array) {
    for (let at = 0; at < bytes.length; at += MAX_DATA) {
      this.send(tunnelMessage(Op.data, this.id, bytes.subarray(at, at + MAX_DATA)));
    }
  }

  /** The app handed on `bytes` of what floon sent: floon may send so much more. */
  consumed(bytes: number) {
    const payload = new Uint8Array(4);
    new DataView(payload.buffer).setUint32(0, bytes);
    this.send(tunnelMessage(Op.credit, this.id, payload));
  }

  /** The app sends no more. */
  end() {
    if (this.weEnded) return;
    this.weEnded = true;
    this.send(tunnelMessage(Op.end, this.id));
    if (this.floonEnded) this.over();
  }

  /** Ends the stream at once, both ways. */
  reset() {
    this.over();
    this.send(tunnelMessage(Op.reset, this.id));
  }

  /** floon sends no more. */
  theyEnded() {
    this.floonEnded = true;
    if (this.weEnded) this.over();
  }
}
