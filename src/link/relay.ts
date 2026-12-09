// The app's connection to a relay: one for all the floons the app works
// with through it. It proves the app's key, tells the relay which floons
// the app works with, and passes frames to and from each, as floon's
// relay protocol says (crates/relay/src/wire.rs). It connects again after
// a loss, waiting longer each time, up to half a minute. As a phone's
// network changes under it without a word, it asks the relay now and then,
// and when the app comes back to the front, whether the connection still
// carries, and connects again if not.

import { x25519 } from '@noble/curves/ed25519.js';
import { blake2s } from '@noble/hashes/blake2.js';

import { concat, fromBase64, toBase64, utf8 } from './bytes';

/** The app's key pair. */
export interface Identity {
  secret: Uint8Array;
  key: Uint8Array;
}

/** What a floon's link hears from the relay. */
export interface Peer {
  /** The relay knows the app: from now on, what is sent goes through. */
  ready?(): void;
  online(): void;
  offline(): void;
  /** A frame's body from the floon. */
  frame(body: Uint8Array): void;
}

type FromRelay =
  | { type: 'challenge'; relay: string }
  | { type: 'ready' }
  | { type: 'online'; key: string }
  | { type: 'offline'; key: string }
  | { type: 'pong' }
  | { type: 'error'; code: string; message: string };

// Since v2 a proof names the relay's host, so that a relay cannot pass on
// to another a proof made for it.
const PROOF_CONTEXT = utf8('floon relay v2 hello');
const TOKEN_CONTEXT = utf8('floon relay v1 pairing token');
const KEY_LENGTH = 32;
const LONGEST_WAIT = 30_000;
/** How often the app asks whether the connection still carries. */
const CHECK_EVERY = 20_000;
/** How long the relay may take to answer, before the connection counts as gone. */
const ANSWER_WITHIN = 5_000;

/** The proof that the app holds `identity`'s secret, for `challenge` from the relay at `host` (see `hostOf`). */
export function prove(identity: Identity, challenge: Uint8Array, host: string): Uint8Array {
  const shared = x25519.getSharedSecret(identity.secret, challenge);
  return blake2s(concat(PROOF_CONTEXT, challenge, identity.key, utf8(host)), { key: shared });
}

/**
 * The host of a relay's address (`wss://relay.example:8443/…`) as a proof
 * names it: in lower case, without the default ports, as floon reads it
 * (crates/relay/src/wire.rs, `host`).
 */
export function hostOf(url: string): string {
  const rest = url.includes('://') ? url.slice(url.indexOf('://') + 3) : url;
  const authority = rest.split(/[/?#]/)[0] ?? '';
  const host = authority
    .slice(authority.lastIndexOf('@') + 1)
    .trim()
    .toLowerCase();
  return host.replace(/:(443|80)$/, '');
}

/** The token of a pairing invite, made from its secret. */
export const pairingToken = (secret: Uint8Array) => blake2s(TOKEN_CONTEXT, { key: secret });

export class RelaySocket {
  private socket: WebSocket | null = null;
  private ready = false;
  private readonly peers = new Map<string, Peer>();
  /** The floons the relay said are online. */
  private readonly online = new Set<string>();
  /** Errors the relay reports, for whoever waits on one. */
  private readonly errors = new Set<(code: string) => void>();
  private wait = 1000;
  private retry: ReturnType<typeof setTimeout> | null = null;
  /** The relay said the app's key connected elsewhere: it waits to be woken, rather than take it back. */
  private replaced = false;
  private checks: ReturnType<typeof setInterval> | null = null;
  /** Running while the relay owes an answer. */
  private unanswered: ReturnType<typeof setTimeout> | null = null;

  constructor(
    readonly url: string,
    private readonly identity: Identity,
  ) {}

  /** Hears what the relay says of the floon with `key`, until the function returned is called. */
  attach(key: string, peer: Peer): () => void {
    this.peers.set(key, peer);
    this.replaced = false;
    this.connect();
    this.sendWatched();
    // Ready already, and maybe known online: the relay does not say it again.
    if (this.ready) {
      queueMicrotask(() => {
        if (this.peers.get(key) !== peer || !this.ready) return;
        peer.ready?.();
        if (this.online.has(key)) peer.online();
      });
    }
    return () => {
      if (this.peers.get(key) !== peer) return;
      this.peers.delete(key);
      if (this.peers.size === 0) this.close();
      else this.sendWatched();
    };
  }

  /** Asks the relay to let the app reach `floon` with an invite's token. */
  pair(floon: string, token: Uint8Array) {
    this.tell({ type: 'pair', floon, token: toBase64(token) });
  }

  /** Calls `listener` with every error the relay reports. */
  onError(listener: (code: string) => void): () => void {
    this.errors.add(listener);
    return () => this.errors.delete(listener);
  }

  /** Connects now if it is not, e.g. when the app comes back to the foreground. */
  wake() {
    if (this.peers.size === 0) return;
    if (this.socket) return this.check();
    if (this.retry) clearTimeout(this.retry);
    this.retry = null;
    this.replaced = false;
    this.wait = 1000;
    this.connect();
  }

  /** Sends a frame's body to the floon with `key`. */
  send(key: string, body: Uint8Array) {
    const to = fromBase64(key);
    if (!this.ready || !this.socket || !to) return;
    this.socket.send(concat(to, body));
  }

  private connect() {
    if (this.socket || this.retry) return;
    const socket = new WebSocket(`${this.url.replace(/\/$/, '')}/v1`);
    socket.binaryType = 'arraybuffer';
    this.socket = socket;
    socket.onmessage = ({ data }) => {
      // Whatever comes shows the connection carries.
      if (this.unanswered) clearTimeout(this.unanswered);
      this.unanswered = null;
      // What the relay sends is not trusted: what cannot be read ends the connection, not the app.
      try {
        if (typeof data === 'string') this.receive(JSON.parse(data) as FromRelay);
        else this.frame(new Uint8Array(data as ArrayBuffer));
      } catch {
        socket.close();
      }
    };
    socket.onclose = () => this.lost(socket);
    socket.onerror = () => socket.close();
  }

  private receive(message: FromRelay | null) {
    if (typeof message !== 'object' || message === null) return this.socket?.close();
    switch (message.type) {
      case 'challenge': {
        const challenge = fromBase64(message.relay);
        if (challenge?.length !== KEY_LENGTH) return this.socket?.close();
        const proof = prove(this.identity, challenge, hostOf(this.url));
        return this.tell({ type: 'hello', key: toBase64(this.identity.key), proof: toBase64(proof) }, true);
      }
      case 'ready':
        this.ready = true;
        this.wait = 1000;
        this.checks = setInterval(() => this.check(), CHECK_EVERY);
        for (const peer of this.peers.values()) peer.ready?.();
        return this.sendWatched();
      case 'online':
        this.online.add(message.key);
        return this.peers.get(message.key)?.online();
      case 'offline':
        this.online.delete(message.key);
        return this.peers.get(message.key)?.offline();
      case 'pong':
        return;
      case 'error':
        if (message.code === 'replaced') this.replaced = true;
        for (const listener of this.errors) listener(message.code);
    }
  }

  private frame(frame: Uint8Array) {
    if (frame.length <= KEY_LENGTH) return;
    const from = toBase64(frame.subarray(0, KEY_LENGTH));
    this.peers.get(from)?.frame(frame.subarray(KEY_LENGTH));
  }

  /** Asks the relay to answer; without an answer soon, connects again. */
  private check() {
    const socket = this.socket;
    if (!socket || !this.ready || this.unanswered) return;
    this.tell({ type: 'ping' });
    this.unanswered = setTimeout(() => {
      this.unanswered = null;
      socket.close();
      // A dead connection may take long to say it closed.
      this.lost(socket);
    }, ANSWER_WITHIN);
  }

  /** Stops asking whether the connection carries. */
  private stopChecks() {
    if (this.checks) clearInterval(this.checks);
    if (this.unanswered) clearTimeout(this.unanswered);
    this.checks = null;
    this.unanswered = null;
  }

  private sendWatched() {
    this.tell({ type: 'watch', keys: [...this.peers.keys()] });
  }

  private tell(message: object, beforeReady = false) {
    if (this.socket?.readyState === WebSocket.OPEN && (this.ready || beforeReady)) {
      this.socket.send(JSON.stringify(message));
    }
  }

  private lost(socket: WebSocket) {
    if (this.socket !== socket) return;
    this.stopChecks();
    this.socket = null;
    this.ready = false;
    this.online.clear();
    for (const peer of this.peers.values()) peer.offline();
    if (this.peers.size === 0 || this.replaced) return;
    this.retry = setTimeout(
      () => {
        this.retry = null;
        this.connect();
      },
      this.wait + Math.random() * 500,
    );
    this.wait = Math.min(this.wait * 2, LONGEST_WAIT);
  }

  private close() {
    if (this.retry) clearTimeout(this.retry);
    this.retry = null;
    this.stopChecks();
    const socket = this.socket;
    this.socket = null;
    this.ready = false;
    this.online.clear();
    socket?.close();
  }
}

/** The app's sockets, one per relay. */
const sockets = new Map<string, RelaySocket>();

/** Connects every socket that is not, e.g. when the app comes back to the foreground. */
export function wakeRelays() {
  for (const socket of sockets.values()) socket.wake();
}

/** The socket to `url`, made the first time it is needed. */
export function relayAt(url: string, identity: Identity): RelaySocket {
  let socket = sockets.get(url);
  if (!socket) {
    socket = new RelaySocket(url, identity);
    sockets.set(url, socket);
  }
  return socket;
}
