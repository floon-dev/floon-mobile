// The connections to the floons the app works with. Until pairing
// exists, that is the demo floon, which runs in the app.

import { connectDemo } from '@/link/demo';

import { Connection } from './connection';

const connections = new Map<string, Connection>();

/** Connects to every floon the app knows, once. */
export function connectAll() {
  if (connections.size > 0) return;
  connections.set('demo', new Connection('demo', 'Demo laptop', connectDemo));
}

/** The connection to floon `id`. */
export function connection(id: string): Connection | undefined {
  return connections.get(id);
}
