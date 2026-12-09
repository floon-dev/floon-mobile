// The connections to the floons the app works with: every paired floon.

import { AppState } from 'react-native';

import { floonLink } from '@/link/floon-link';
import { wakeRelays } from '@/link/relay';

import { Connection } from './connection';
import { deviceHello, deviceIdentity, random } from './device';
import { loadLaunches } from './launches';
import { forgetFloon, labelFloon, type SavedFloon, savedFloons } from './saved';
import { addFloon, removeFloon, setLoaded } from './store';

const connections = new Map<string, Connection>();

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
  const [floons] = await Promise.all([savedFloons(), loadLaunches()]);
  await Promise.all(floons.map(connect));
  setLoaded();
}

/** Connects to `floon`, e.g. once it paired. */
export async function connect(floon: SavedFloon) {
  connections.get(floon.key)?.close();
  const identity = await deviceIdentity();
  const link = floonLink(floon, identity, deviceHello(), random);
  connections.set(floon.key, new Connection(floon.key, floon.label || floon.name, link));
}

/** Names floon `id` `label` in the app; an empty label gives it floon's own name again. */
export async function rename(id: string, label: string) {
  const saved = await labelFloon(id, label.trim());
  if (saved) addFloon(id, saved.label || saved.name);
}

/** Disconnects from floon `id` and forgets it. */
export async function forget(id: string) {
  connections.get(id)?.close();
  connections.delete(id);
  removeFloon(id);
  await forgetFloon(id);
}

/** The connection to floon `id`. */
export function connection(id: string): Connection | undefined {
  return connections.get(id);
}
