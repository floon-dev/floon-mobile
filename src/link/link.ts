// The connection to one floon: messages of floon's protocol, both ways.
// The app sees only this; how the messages travel (the relay, end-to-end
// encrypted, or the demo floon in this process) is up to each link.

import type { ClientMessage, ServerMessage } from '@/protocol';

/** How a link is doing. */
export type LinkState = 'connecting' | 'open' | 'offline';

/** What a link tells the app. */
export interface LinkEvents {
  message(message: ServerMessage): void;
  state(state: LinkState): void;
}

/** An open link to a floon. */
export interface Link {
  send(message: ClientMessage): void;
  close(): void;
}

/** Opens a link, which reports to `events` from then on. */
export type Connect = (events: LinkEvents) => Link;
