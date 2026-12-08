// The connections to the floons the app works with: every paired floon,
// and the demo floon while the user tries it.

import { AppState } from 'react-native';

import { connectDemo } from '@/link/demo';
import { floonLink } from '@/link/floon-link';
import { wakeRelays } from '@/link/relay';

import { Connection } from './connection';
import { deviceHello, deviceIdentity, random } from './device';
import { forgetFloon, type SavedFloon, savedFloons } from './saved';
import { removeFloon, setLoaded } from './store';

const connections = new Map<string, Connection>();

/** The demo floon's id. */
export const DEMO = 'demo';

let started = false;

/** Connects to every paired floon, once. */
export async function connectAll() {
  if (started) return;
  started = true;
  // The system closes connections of an app in the background; back in
  // front, the app connects again at once.
  AppState.addEventListener('change', (state) => {
    if (state === 'active') wakeRelays();
  });
  const floons = await savedFloons();
  await Promise.all(floons.map(connect));
  setLoaded();
}

/** Connects to `floon`, e.g. once it paired. */
export async function connect(floon: SavedFloon) {
  connections.get(floon.key)?.close();
  const identity = await deviceIdentity();
  const link = floonLink(floon, identity, deviceHello(), random);
  connections.set(floon.key, new Connection(floon.key, floon.name, link));
}

/** Starts the demo floon, which runs in the app. */
export function startDemo() {
  if (!connections.has(DEMO)) connections.set(DEMO, new Connection(DEMO, 'Demo laptop', connectDemo));
}

/** Disconnects from floon `id` and forgets it. */
export async function forget(id: string) {
  connections.get(id)?.close();
  connections.delete(id);
  removeFloon(id);
  if (id !== DEMO) await forgetFloon(id);
}

/** The connection to floon `id`. */
export function connection(id: string): Connection | undefined {
  return connections.get(id);
}
