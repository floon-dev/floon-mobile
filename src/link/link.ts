// The connection to one floon: messages of floon's protocol, both ways.
// The app sees only this; how the messages travel (through the relay,
// encrypted end to end) is up to the link.

import type { ClientMessage, ServerMessage } from '@/protocol';

/** How a link is doing. */
export type LinkState = 'connecting' | 'open' | 'offline';

/** What a link tells the app. */
export interface LinkEvents {
  message(message: ServerMessage): void;
  /** A message of the tunnel that carries the browser's connections (`tunnel.ts`). */
  tunnel(message: Uint8Array): void;
  state(state: LinkState): void;
}

/** An open link to a floon. */
export interface Link {
  send(message: ClientMessage): void;
  /** Sends a message of the tunnel (`tunnel.ts`). */
  sendTunnel(message: Uint8Array): void;
  close(): void;
}

/** Opens a link, which reports to `events` from then on. */
export type Connect = (events: LinkEvents) => Link;
